import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query, queryOne } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const reviews = await query(
    `SELECT r.*, p.title AS property_title, p.slug AS property_slug
     FROM property_reviews r
     JOIN properties p ON p.id = r.property_id
     WHERE p.owner_id = ? AND p.deleted_at IS NULL
     ORDER BY r.created_at DESC`,
    [ctx.owner.id]
  );

  return NextResponse.json({ reviews });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const id = String(body.id ?? "").trim();
  const ownerReply = String(body.owner_reply ?? "").trim();

  if (!id || !ownerReply) {
    return NextResponse.json(
      { error: "ID ulasan dan balasan wajib diisi." },
      { status: 400 }
    );
  }

  const existing = await queryOne<{ id: string; property_id: string }>(
    `SELECT r.id, r.property_id
     FROM property_reviews r
     JOIN properties p ON p.id = r.property_id
     WHERE r.id = ? AND p.owner_id = ?
     LIMIT 1`,
    [id, ctx.owner.id]
  );

  if (!existing) {
    return NextResponse.json({ error: "Ulasan tidak ditemukan." }, { status: 404 });
  }

  await execute(
    "UPDATE property_reviews SET owner_reply = ? WHERE id = ?",
    [ownerReply, id]
  );

  emitRealtimeEvent("marketplace", { entityId: existing.property_id });
  return NextResponse.json({ ok: true });
}
