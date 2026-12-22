import { unstable_cache } from "next/cache";
import { ensurePropertyFeatureColumns, query, queryOne } from "./mysql";
import type {
  Facility,
  Property,
  PropertyBrand,
  PropertyImage,
  Room,
  RoomImage,
} from "@/types/database";

export async function fetchPublishedMarketplacePropertiesRaw(): Promise<Property[]> {
  try {
    await ensurePropertyFeatureColumns();
    const props = await query<Property & { owner_email?: string | null }>(
      `SELECT p.*, pr.email AS owner_email
       FROM properties p
       JOIN subscriptions s ON s.owner_id = p.owner_id
       JOIN owners o ON o.id = p.owner_id
       JOIN profiles pr ON pr.id = o.user_id
       WHERE p.deleted_at IS NULL
         AND p.is_published = 1
         AND s.subscription_status = 'active'
         AND (s.end_date IS NULL OR s.end_date > NOW())
       ORDER BY p.created_at DESC
       LIMIT 60`
    );

    if (props.length === 0) return [];

    const propIds = props.map((p) => p.id);
    const placeholders = propIds.map(() => "?").join(",");

    const [images, propFacs] = await Promise.all([
      query<PropertyImage>(
        `SELECT * FROM property_images WHERE property_id IN (${placeholders}) ORDER BY sort_order ASC`,
        propIds
      ),
      query<{ property_id: string; id: string; name: string; slug: string; icon_name: string; category: string }>(
        `SELECT pf.property_id, f.id, f.name, f.slug, f.icon_name, f.category
         FROM property_facilities pf
         JOIN facilities f ON f.id = pf.facility_id
         WHERE pf.property_id IN (${placeholders})`,
        propIds
      ),
    ]);

    return props.map((p) => ({
      ...p,
      category_tags:
        typeof p.category_tags === "string"
          ? JSON.parse(p.category_tags)
          : p.category_tags ?? [],
      is_published: Boolean(p.is_published),
      is_verified: true,
      is_demo: Boolean(p.is_demo || p.owner_email?.endsWith("@kostkita.demo") || p.slug?.endsWith("-demo")),
      video_url: p.video_url ?? null,
      property_images: images.filter((img) => img.property_id === p.id),
      property_facilities: propFacs
        .filter((f) => f.property_id === p.id)
        .map((f) => ({
          facilities: {
            id: f.id,
            name: f.name,
            slug: f.slug,
            icon_name: f.icon_name,
            category: f.category,
          },
        })),
    }));
  } catch (err) {
    console.error("[db] getPublishedMarketplaceProperties error:", err);
    return [];
  }
}

export const getPublishedMarketplaceProperties = unstable_cache(
  fetchPublishedMarketplacePropertiesRaw,
  ["published-marketplace-properties"],
  { revalidate: 15 }
);

export const getAllFacilities = unstable_cache(
  async (): Promise<Facility[]> => {
    try {
      return await query<Facility>("SELECT * FROM facilities ORDER BY name ASC");
    } catch (err) {
      console.error("[db] getAllFacilities error:", err);
      return [];
    }
  },
  ["all-facilities"],
  { revalidate: 60 }
);

const fetchPropertyDetailBySlugRaw = async (slug: string): Promise<{
  property: Property | null;
  brand: PropertyBrand | null;
  rooms: Room[];
}> => {
  await ensurePropertyFeatureColumns();
  const prop = await queryOne<Property & { owner_email?: string | null }>(
    `SELECT p.*, pr.email AS owner_email
     FROM properties p
     JOIN owners o ON o.id = p.owner_id
     JOIN profiles pr ON pr.id = o.user_id
     WHERE p.slug = ? AND p.deleted_at IS NULL LIMIT 1`,
    [slug]
  );
  if (!prop) return { property: null, brand: null, rooms: [] };

  const [images, propFacs, brand, rooms, activeSub] = await Promise.all([
    query<PropertyImage>(
      "SELECT * FROM property_images WHERE property_id = ? ORDER BY sort_order ASC",
      [prop.id]
    ),
    query<Facility>(
      `SELECT f.* FROM property_facilities pf
       JOIN facilities f ON f.id = pf.facility_id
       WHERE pf.property_id = ?`,
      [prop.id]
    ),
    queryOne<PropertyBrand>("SELECT * FROM property_brands WHERE owner_id = ? LIMIT 1", [
      prop.owner_id,
    ]),
    query<Room>(
      "SELECT * FROM rooms WHERE property_id = ? AND deleted_at IS NULL ORDER BY monthly_price ASC",
      [prop.id]
    ),
    queryOne<{ id: string }>(
      `SELECT id FROM subscriptions
       WHERE owner_id = ? AND subscription_status = 'active'
         AND (end_date IS NULL OR end_date > NOW())
       LIMIT 1`,
      [prop.owner_id]
    ),
  ]);

  let roomImages: RoomImage[] = [];
  if (rooms.length > 0) {
    const rIds = rooms.map((r) => r.id);
    roomImages = await query<RoomImage>(
      `SELECT * FROM room_images WHERE room_id IN (${rIds.map(() => "?").join(",")}) ORDER BY sort_order ASC`,
      rIds
    );
  }

  return {
    property: {
      ...prop,
      category_tags:
        typeof prop.category_tags === "string"
          ? JSON.parse(prop.category_tags)
          : prop.category_tags ?? [],
      is_published: Boolean(prop.is_published),
      is_verified: Boolean(activeSub),
      is_demo: Boolean(prop.is_demo || prop.owner_email?.endsWith("@kostkita.demo") || prop.slug?.endsWith("-demo")),
      video_url: prop.video_url ?? null,
      property_images: images,
      property_facilities: propFacs.map((f) => ({ facilities: f })),
    },
    brand,
    rooms: rooms.map((r) => ({
      ...r,
      is_available: Boolean(r.is_available),
      room_images: roomImages.filter((ri) => ri.room_id === r.id),
    })),
  };
};

export const getPropertyDetailBySlug = unstable_cache(
  fetchPropertyDetailBySlugRaw,
  ["property-detail-by-slug"],
  { revalidate: 10 }
);
