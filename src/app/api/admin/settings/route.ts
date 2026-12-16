import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query } from "@/lib/db/mysql";
import type { QrisConfig } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await query<{ setting_key: string; setting_value: string | Record<string, unknown> }>(
    "SELECT setting_key, setting_value FROM platform_settings WHERE setting_key IN ('qris_config', 'platform_info')"
  );

  let qrisConfig: QrisConfig | null = null;
  let platformInfo: Record<string, string> | null = null;

  for (const r of rows) {
    const parsed =
      typeof r.setting_value === "string" ? JSON.parse(r.setting_value) : r.setting_value;
    if (r.setting_key === "qris_config") qrisConfig = parsed as QrisConfig;
    if (r.setting_key === "platform_info") platformInfo = parsed as Record<string, string>;
  }

  return NextResponse.json({ qrisConfig, platformInfo });
}

export async function PUT(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const key = body.setting_key === "platform_info" ? "platform_info" : "qris_config";
  const value = body.setting_key ? body.value : body;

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

  return NextResponse.json({ ok: true });
}
