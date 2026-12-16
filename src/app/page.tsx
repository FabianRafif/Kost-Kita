import { getCurrentUserContext } from "@/lib/auth/session";
import { query } from "@/lib/db/mysql";
import {
  getAllFacilities,
  getPublishedMarketplaceProperties,
} from "@/lib/db/queries";
import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";
import { MarketplaceClient } from "@/components/marketplace/marketplace-client";

export default async function HomePage() {
  const [userCtx, properties, facilities] = await Promise.all([
    getCurrentUserContext(),
    getPublishedMarketplaceProperties(),
    getAllFacilities(),
  ]);

  let favoriteIds: string[] = [];
  if (userCtx) {
    try {
      const favRows = await query<{ property_id: string }>(
        "SELECT property_id FROM favorites WHERE user_id = ?",
        [userCtx.userId]
      );
      favoriteIds = favRows.map((f) => f.property_id);
    } catch {
      favoriteIds = [];
    }
  }

  const cities = Array.from(
    new Set(properties.map((p) => p.city).filter(Boolean))
  ).sort();

  return (
    <div className="min-h-screen bg-white">
      <MarketplaceNav
        userRole={userCtx?.role}
        isLoggedIn={Boolean(userCtx)}
        hideDesktopHeader
      />

      <MarketplaceClient
        initialProperties={properties}
        facilities={facilities}
        cities={cities}
        initialFavoriteIds={favoriteIds}
        userId={userCtx?.userId ?? null}
        userRole={userCtx?.role ?? null}
        isLoggedIn={Boolean(userCtx)}
      />
    </div>
  );
}
