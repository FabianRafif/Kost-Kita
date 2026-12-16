import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query } from "@/lib/db/mysql";
import type { NotificationItem } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const items = await query<NotificationItem>(
    "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
    [ctx.userId]
  );

  return NextResponse.json({
    notifications: items.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
  });
}

export async function PATCH() {
  const ctx = await getCurrentUserContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  await execute("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0", [
    ctx.userId,
  ]);
  return NextResponse.json({ ok: true });
}
