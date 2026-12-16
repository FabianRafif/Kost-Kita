import Link from "next/link";
import { MapPin, MessageCircle, Building2, AlertTriangle } from "lucide-react";
import { query, queryOne } from "@/lib/db/mysql";
import { buildWhatsAppUrl } from "@/lib/utils";
import { KostCard } from "@/components/marketplace/kost-card";
import { Button } from "@/components/ui/button";
import type { Property, PropertyBrand, PropertyImage } from "@/types/database";

export default async function MitraBrandPublicPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const brand = await queryOne<PropertyBrand>(
    `SELECT pb.*
     FROM property_brands pb
     JOIN subscriptions s ON s.owner_id = pb.owner_id
     WHERE pb.slug = ?
       AND pb.is_published = 1
       AND s.subscription_status = 'active'
       AND (s.end_date IS NULL OR s.end_date > NOW())
     LIMIT 1`,
    [slug]
  );

  if (!brand) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 px-4">
        <div className="max-w-md text-center space-y-3 rounded-3xl border border-zinc-200 bg-white p-8">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="text-lg font-bold text-zinc-900">Halaman Brand Tidak Aktif</h1>
          <p className="text-sm text-zinc-500">
            Halaman brand kos ini sedang tidak aktif atau langganan mitra telah berakhir.
          </p>
          <Link href="/" className="inline-block pt-2">
            <Button size="sm">Kembali ke Marketplace</Button>
          </Link>
        </div>
      </div>
    );
  }

  const rawProperties = await query<Property>(
    "SELECT * FROM properties WHERE owner_id = ? AND deleted_at IS NULL AND is_published = 1 ORDER BY created_at DESC",
    [brand.owner_id]
  );

  let images: PropertyImage[] = [];
  if (rawProperties.length > 0) {
    const ids = rawProperties.map((p) => p.id);
    images = await query<PropertyImage>(
      `SELECT * FROM property_images WHERE property_id IN (${ids.map(() => "?").join(",")}) ORDER BY sort_order ASC`,
      ids
    );
  }

  const properties: Property[] = rawProperties.map((p) => ({
    ...p,
    property_images: images.filter((i) => i.property_id === p.id),
  }));

  const primaryColor = brand.primary_color || "#18181B";

  return (
    <div className="min-h-screen bg-zinc-50 pb-16">
      <div className="relative h-52 sm:h-64 w-full bg-zinc-900 overflow-hidden">
        {brand.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={brand.cover_url}
            alt={brand.brand_name}
            className="h-full w-full object-cover opacity-85"
          />
        ) : (
          <div className="h-full w-full" style={{ backgroundColor: primaryColor }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute top-4 left-4">
          <Link
            href="/"
            className="rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-zinc-900 shadow-sm hover:bg-white"
          >
            ← KostKita Marketplace
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="relative -mt-12 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
                {brand.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={brand.logo_url}
                    alt={brand.brand_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Building2 className="h-7 w-7 text-zinc-700" />
                )}
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">
                  {brand.brand_name}
                </h1>
                {brand.tagline && <p className="text-sm text-zinc-500">{brand.tagline}</p>}
                {(brand.address || brand.city) && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-zinc-500">
                    <MapPin className="h-3.5 w-3.5" />
                    {[brand.address, brand.city].filter(Boolean).join(", ")}
                  </p>
                )}
              </div>
            </div>

            {brand.whatsapp_number && (
              <a
                href={buildWhatsAppUrl(
                  brand.whatsapp_number,
                  `Halo ${brand.brand_name}, saya ingin bertanya tentang ketersediaan kamar kos.`
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button style={{ backgroundColor: primaryColor }} className="gap-2 w-full sm:w-auto">
                  <MessageCircle className="h-4 w-4" />
                  Chat Pemilik
                </Button>
              </a>
            )}
          </div>

          {brand.description && (
            <p className="mt-4 border-t border-zinc-100 pt-4 text-sm text-zinc-600 leading-relaxed whitespace-pre-line">
              {brand.description}
            </p>
          )}
        </div>

        <div className="mt-8 space-y-4">
          <h2 className="text-lg font-bold text-zinc-900">
            Properti dari {brand.brand_name} ({properties.length})
          </h2>

          {properties.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
              Belum ada properti yang dipublikasikan oleh mitra ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {properties.map((prop) => (
                <KostCard key={prop.id} property={prop} accentColor={primaryColor} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
