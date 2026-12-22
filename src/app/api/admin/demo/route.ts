import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { ensurePropertyFeatureColumns, execute, queryOne } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import { logAuditEvent } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensurePropertyFeatureColumns();

  const [settingRow, counts] = await Promise.all([
    queryOne<{ setting_value: string | { enabled?: boolean } }>(
      "SELECT setting_value FROM platform_settings WHERE setting_key = 'demo_mode_config' LIMIT 1"
    ),
    queryOne<{ total_demo: number; published_demo: number }>(
      `SELECT COUNT(*) AS total_demo,
              SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) AS published_demo
       FROM properties
       WHERE is_demo = 1 AND deleted_at IS NULL`
    ),
  ]);

  let enabled = Number(counts?.published_demo ?? 0) > 0;
  if (settingRow?.setting_value) {
    const parsed =
      typeof settingRow.setting_value === "string"
        ? (JSON.parse(settingRow.setting_value) as { enabled?: boolean })
        : settingRow.setting_value;
    if (typeof parsed?.enabled === "boolean") {
      enabled = parsed.enabled;
    }
  }

  return NextResponse.json({
    enabled,
    demoCount: Number(counts?.total_demo ?? 0),
    publishedDemoCount: Number(counts?.published_demo ?? 0),
  });
}

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensurePropertyFeatureColumns();
  const body = (await req.json()) as { enabled?: boolean };
  const enabled = Boolean(body.enabled);
  const jsonValue = JSON.stringify({ enabled });

  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM platform_settings WHERE setting_key = 'demo_mode_config' LIMIT 1"
  );
  if (existing) {
    await execute(
      "UPDATE platform_settings SET setting_value = ?, updated_by = ? WHERE setting_key = 'demo_mode_config'",
      [jsonValue, ctx.userId]
    );
  } else {
    await execute(
      "INSERT INTO platform_settings (id, setting_key, setting_value, updated_by) VALUES (?, 'demo_mode_config', ?, ?)",
      [crypto.randomUUID(), jsonValue, ctx.userId]
    );
  }

  await execute(
    "UPDATE properties SET is_published = ? WHERE is_demo = 1 AND deleted_at IS NULL",
    [enabled ? 1 : 0]
  );

  await logAuditEvent({
    actorId: ctx.userId,
    action: enabled ? "ENABLE_DEMO_ACCOUNTS" : "DISABLE_DEMO_ACCOUNTS",
    entityType: "platform_settings",
    entityId: "demo_mode_config",
    metadata: { enabled },
  });

  revalidatePath("/");
  revalidatePath("/kos/[slug]", "page");
  emitRealtimeEvent("marketplace");

  return NextResponse.json({ ok: true, enabled });
}
