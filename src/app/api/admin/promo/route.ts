import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import { logAuditEvent } from "@/lib/audit";
import {
  DEFAULT_AD_BANNERS,
  DEFAULT_PROMO,
  DEFAULT_RUNNING_TEXT,
  type AdBannerItem,
  type PromoConfig,
  type RunningTextConfig,
} from "@/app/api/marketplace/promo/route";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [rows, mitras] = await Promise.all([
    query<{ setting_key: string; setting_value: string | Record<string, unknown> }>(
      "SELECT setting_key, setting_value FROM platform_settings WHERE setting_key IN ('running_text_config', 'promo_config', 'ad_banners')"
    ),
    query<{
      id: string;
      user_id: string;
      business_name: string;
      whatsapp_number: string;
      city: string;
      email: string;
    }>(
      `SELECT o.id, o.user_id, o.business_name, o.whatsapp_number, o.city, p.email
       FROM owners o
       JOIN profiles p ON p.id = o.user_id
       WHERE o.status = 'active'
       ORDER BY o.created_at DESC`
    ),
  ]);

  let runningText: RunningTextConfig = DEFAULT_RUNNING_TEXT;
  let promo: PromoConfig = DEFAULT_PROMO;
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

  return NextResponse.json({ runningText, promo, adBanners, mitras });
}

export async function PUT(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const key =
    body.setting_key === "promo_config"
      ? "promo_config"
      : body.setting_key === "ad_banners"
      ? "ad_banners"
      : "running_text_config";
  const value = body.value ?? (key === "ad_banners" ? [] : {});

  const existing = await query<{ id: string }>(
    "SELECT id FROM platform_settings WHERE setting_key = ? LIMIT 1",
    [key]
  );

  if (existing.length > 0) {
    await execute(
      "UPDATE platform_settings SET setting_value = ?, updated_by = ? WHERE setting_key = ?",
      [JSON.stringify(value), ctx.userId, key]
    );
  } else {
    await execute(
      "INSERT INTO platform_settings (id, setting_key, setting_value, updated_by) VALUES (?, ?, ?, ?)",
      [crypto.randomUUID(), key, JSON.stringify(value), ctx.userId]
    );
  }

  emitRealtimeEvent("promo", { entityId: key });
  await logAuditEvent({
    actorId: ctx.userId,
    action:
      key === "promo_config"
        ? "UPDATE_PROMO"
        : key === "ad_banners"
        ? "UPDATE_AD_BANNERS"
        : "UPDATE_RUNNING_TEXT",
    entityType: "platform_settings",
    entityId: key,
    metadata:
      key === "ad_banners"
        ? { count: Array.isArray(value) ? value.length : 0 }
        : { is_published: value?.is_published ?? value?.is_active ?? false },
  });

  return NextResponse.json({ ok: true });
}

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { title, message } = await req.json();
  const mitras = await query<{ user_id: string }>(
    "SELECT user_id FROM owners WHERE status = 'active'"
  );

  for (const m of mitras) {
    await execute(
      `INSERT INTO notifications (id, user_id, title, body, type, link, is_read)
       VALUES (?, ?, ?, ?, 'promo', '/mitra/notifikasi', 0)`,
      [crypto.randomUUID(), m.user_id, String(title || "Info Promo Kost Kita"), String(message || "")]
    );
  }

  emitRealtimeEvent("notifications");
  return NextResponse.json({ ok: true, count: mitras.length });
}
