import { notFound } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/session";
import { query, queryOne } from "@/lib/db/mysql";
import { getPropertyDetailBySlug } from "@/lib/db/queries";
import { PropertyDetailClient } from "@/components/marketplace/property-detail-client";
import type { PropertyReviewRow } from "@/app/api/reviews/route";

export const dynamic = "force-dynamic";

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ property, brand, rooms }, userCtx] = await Promise.all([
    getPropertyDetailBySlug(slug),
    getCurrentUserContext(),
  ]);

  if (!property) {
    notFound();
  }

  const [fav, reviews] = await Promise.all([
    userCtx
      ? queryOne<{ id: string }>(
          "SELECT id FROM favorites WHERE user_id = ? AND property_id = ? LIMIT 1",
          [userCtx.userId, property.id]
        )
      : Promise.resolve(null),
    query<PropertyReviewRow>(
      `SELECT * FROM property_reviews
       WHERE property_id = ?
       ORDER BY is_verified_tenant DESC, created_at DESC`,
      [property.id]
    ).catch(() => [] as PropertyReviewRow[]),
  ]);

  const isFavorited = Boolean(fav);

  return (
    <PropertyDetailClient
      initialProperty={property}
      brand={brand}
      initialRooms={rooms}
      initialReviews={reviews}
      initialIsFavorited={isFavorited}
      userId={userCtx?.userId ?? null}
    />
  );
}
