import { getCurrentUserContext } from "@/lib/auth/session";
import { query } from "@/lib/db/mysql";
import {
  getAllFacilities,
  getPublishedMarketplaceProperties,
} from "@/lib/db/queries";
import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";
import { MarketplaceClient } from "@/components/marketplace/marketplace-client";
import {
  DEFAULT_AD_BANNERS,
  DEFAULT_PROMO,
  DEFAULT_RUNNING_TEXT,
  type AdBannerItem,
} from "@/app/api/marketplace/promo/route";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [userCtx, properties, facilities, settingRows] = await Promise.all([
    getCurrentUserContext(),
    getPublishedMarketplaceProperties(),
    getAllFacilities(),
    query<{ setting_key: string; setting_value: string | Record<string, unknown> }>(
      "SELECT setting_key, setting_value FROM platform_settings WHERE setting_key IN ('running_text_config', 'promo_config', 'ad_banners')"
    ).catch(() => []),
  ]);

  let runningText = DEFAULT_RUNNING_TEXT;
  let promo = DEFAULT_PROMO;
  let adBanners: AdBannerItem[] = DEFAULT_AD_BANNERS;

  for (const r of settingRows) {
    const val = typeof r.setting_value === "string" ? JSON.parse(r.setting_value) : r.setting_value;
    if (r.setting_key === "running_text_config" && val) {
      runningText = { ...DEFAULT_RUNNING_TEXT, ...val };
    }
    if (r.setting_key === "promo_config" && val) {
      promo = { ...DEFAULT_PROMO, ...val };
    }
    if (r.setting_key === "ad_banners" && Array.isArray(val)) {
      adBanners = val as AdBannerItem[];
    }
  }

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

      <main>
        <MarketplaceClient
          initialProperties={properties}
          facilities={facilities}
          cities={cities}
          initialFavoriteIds={favoriteIds}
          initialRunningText={runningText.is_active ? runningText : null}
          initialPromo={promo.is_published ? promo : null}
          initialAdBanners={adBanners.filter((b) => b.is_active)}
          userId={userCtx?.userId ?? null}
          userRole={userCtx?.role ?? null}
          isLoggedIn={Boolean(userCtx)}
        />
      </main>
    </div>
  );
}
