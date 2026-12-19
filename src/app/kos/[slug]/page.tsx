import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/session";
import { query, queryOne } from "@/lib/db/mysql";
import { getPropertyDetailBySlug } from "@/lib/db/queries";
import { formatRupiah } from "@/lib/utils";
import { PropertyDetailClient } from "@/components/marketplace/property-detail-client";
import type { PropertyReviewRow } from "@/app/api/reviews/route";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { property } = await getPropertyDetailBySlug(slug);
  if (!property) {
    return { title: "Kos Tidak Ditemukan — KostKita" };
  }

  const rawImg =
    property.property_images?.find((i) => i.is_primary)?.image_url ??
    property.property_images?.[0]?.image_url ??
    "/images/hero-kost.jpg";
  const imageUrl = rawImg.startsWith("http")
    ? rawImg
    : `https://kostkitaid-nu.vercel.app${rawImg.startsWith("/") ? rawImg : `/${rawImg}`}`;

  const priceText =
    property.min_price > 0 ? `Mulai ${formatRupiah(property.min_price)}/bln` : "Hubungi Pemilik";
  const description = `${property.district}, ${property.city} · ${priceText} · ${property.available_rooms} kamar tersedia`;

  return {
    title: `${property.title} — KostKita`,
    description,
    openGraph: {
      title: property.title,
      description,
      url: `https://kostkitaid-nu.vercel.app/kos/${property.slug}`,
      siteName: "KostKita",
      images: [{ url: imageUrl, width: 1200, height: 630, alt: property.title }],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: property.title,
      description,
      images: [imageUrl],
    },
  };
}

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

  const [fav, reviews, profile] = await Promise.all([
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
    userCtx
      ? queryOne<{ full_name: string | null; phone: string | null }>(
          "SELECT full_name, phone FROM profiles WHERE id = ? LIMIT 1",
          [userCtx.userId]
        ).catch(() => null)
      : Promise.resolve(null),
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
      initialUserName={profile?.full_name ?? ""}
      initialUserPhone={profile?.phone ?? ""}
    />
  );
}
