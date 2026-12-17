import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query, queryOne } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";

const ALLOWED_STATUSES = ["open", "in_progress", "resolved", "closed"] as const;

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const complaints = await query(
    `SELECT c.*, p.title AS property_title, r.name AS room_name
     FROM kost_complaints c
     JOIN properties p ON p.id = c.property_id
     LEFT JOIN rooms r ON r.id = c.room_id
     WHERE c.owner_id = ?
     ORDER BY CASE WHEN c.status = 'open' THEN 0 WHEN c.status = 'in_progress' THEN 1 ELSE 2 END, c.created_at DESC`,
    [ctx.owner.id]
  );

  return NextResponse.json({ complaints });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const id = String(body.id ?? "").trim();
  const status = String(body.status ?? "").trim();
  const mitraReply = body.mitra_reply !== undefined ? String(body.mitra_reply).trim() : null;

  if (!id || !ALLOWED_STATUSES.includes(status as (typeof ALLOWED_STATUSES)[number])) {
    return NextResponse.json({ error: "Data status komplain tidak valid." }, { status: 400 });
  }

  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM kost_complaints WHERE id = ? AND owner_id = ? LIMIT 1",
    [id, ctx.owner.id]
  );
  if (!existing) {
    return NextResponse.json({ error: "Komplain tidak ditemukan." }, { status: 404 });
  }

  await execute(
    `UPDATE kost_complaints
     SET status = ?,
         mitra_reply = COALESCE(?, mitra_reply),
         resolved_at = CASE WHEN ? IN ('resolved', 'closed') THEN CURRENT_TIMESTAMP ELSE NULL END,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND owner_id = ?`,
    [status, mitraReply, status, id, ctx.owner.id]
  );

  emitRealtimeEvent("complaints", { entityId: id, ownerId: ctx.owner.id });
  return NextResponse.json({ ok: true });
}
