import { getCurrentUserContext } from "@/lib/auth/session";
import { query } from "@/lib/db/mysql";
import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";
import { FavoritClient } from "@/components/marketplace/favorit-client";
import type { Property, PropertyImage } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function FavoritPage() {
  const userCtx = await getCurrentUserContext();
  let properties: Property[] = [];

  if (userCtx) {
    const rows = await query<Property>(
      `SELECT p.*
       FROM favorites f
       JOIN properties p ON p.id = f.property_id
       WHERE f.user_id = ? AND p.deleted_at IS NULL AND p.is_published = 1
       ORDER BY f.created_at DESC`,
      [userCtx.userId]
    );
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const imgs = await query<PropertyImage>(
        `SELECT * FROM property_images WHERE property_id IN (${ids.map(() => "?").join(",")}) ORDER BY sort_order ASC`,
        ids
      );
      properties = rows.map((p) => ({
        ...p,
        property_images: imgs.filter((i) => i.property_id === p.id),
      }));
    }
  }

  return (
    <div className="min-h-screen bg-white pb-24">
      <MarketplaceNav userRole={userCtx?.role} isLoggedIn={Boolean(userCtx)} />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Kos Favorit Saya</h1>
          <p className="text-sm text-zinc-500">Daftar kos yang kamu simpan untuk dicek kembali.</p>
        </div>

        <FavoritClient initialProperties={properties} isLoggedIn={Boolean(userCtx)} />
      </main>
    </div>
  );
}
