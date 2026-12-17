import { notFound } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/session";
import { queryOne } from "@/lib/db/mysql";
import { getPropertyDetailBySlug } from "@/lib/db/queries";
import { PropertyDetailClient } from "@/components/marketplace/property-detail-client";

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

  let isFavorited = false;
  if (userCtx) {
    const fav = await queryOne<{ id: string }>(
      "SELECT id FROM favorites WHERE user_id = ? AND property_id = ? LIMIT 1",
      [userCtx.userId, property.id]
    );
    isFavorited = Boolean(fav);
  }

  return (
    <PropertyDetailClient
      initialProperty={property}
      brand={brand}
      initialRooms={rooms}
      initialIsFavorited={isFavorited}
      userId={userCtx?.userId ?? null}
    />
  );
}
