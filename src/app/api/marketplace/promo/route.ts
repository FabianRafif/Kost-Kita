import { NextResponse } from "next/server";
import { query } from "@/lib/db/mysql";
import {
  DEFAULT_AD_BANNERS,
  DEFAULT_PROMO,
  DEFAULT_RUNNING_TEXT,
  type AdBannerItem,
} from "@/lib/promo-defaults";

export async function GET() {
  const rows = await query<{ setting_key: string; setting_value: string | Record<string, unknown> }>(
    "SELECT setting_key, setting_value FROM platform_settings WHERE setting_key IN ('running_text_config', 'promo_config', 'ad_banners')"
  );

  let runningText = DEFAULT_RUNNING_TEXT;
  let promo = DEFAULT_PROMO;
  let adBanners: AdBannerItem[] = DEFAULT_AD_BANNERS;

  for (const r of rows) {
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

  return NextResponse.json({
    runningText: runningText.is_active ? runningText : null,
    promo: promo.is_published ? promo : null,
    adBanners: adBanners.filter((b) => b.is_active),
  });
}
