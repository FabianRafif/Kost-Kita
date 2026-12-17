import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query, queryOne } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.userId) {
    return NextResponse.json({ complaints: [] });
  }

  const complaints = await query(
    `SELECT c.*, p.title AS property_title, p.slug AS property_slug, r.name AS room_name
     FROM kost_complaints c
     JOIN properties p ON p.id = c.property_id
     LEFT JOIN rooms r ON r.id = c.room_id
     WHERE c.user_id = ?
     ORDER BY c.created_at DESC`,
    [ctx.userId]
  );

  return NextResponse.json({ complaints });
}

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    const body = await req.json();

    const propertyId = String(body.property_id ?? "").trim();
    const roomId = body.room_id ? String(body.room_id).trim() : null;
    const roomLabel = String(body.room_label ?? "").trim();
    const senderName = String(
      body.sender_name ?? ctx?.profile?.full_name ?? ""
    ).trim();
    const senderWhatsapp = String(
      body.sender_whatsapp ?? ctx?.profile?.phone ?? ""
    ).trim();
    const category = String(body.category ?? "").trim();
    const title = String(body.title ?? "").trim();
    const description = String(body.description ?? "").trim();

    if (!propertyId || !senderName || !category || !title || !description) {
      return NextResponse.json(
        { error: "Nama, kategori, judul, dan detail komplain wajib diisi." },
        { status: 400 }
      );
    }

    const prop = await queryOne<{ id: string; owner_id: string; title: string }>(
      "SELECT id, owner_id, title FROM properties WHERE id = ? AND deleted_at IS NULL LIMIT 1",
      [propertyId]
    );
    if (!prop) {
      return NextResponse.json({ error: "Properti kos tidak ditemukan." }, { status: 404 });
    }

    let resolvedRoomLabel = roomLabel;
    if (roomId && !resolvedRoomLabel) {
      const room = await queryOne<{ name: string }>(
        "SELECT name FROM rooms WHERE id = ? AND property_id = ? LIMIT 1",
        [roomId, propertyId]
      );
      if (room) resolvedRoomLabel = room.name;
    }

    const id = crypto.randomUUID();
    await execute(
      `INSERT INTO kost_complaints
       (id, owner_id, property_id, room_id, user_id, sender_name, sender_whatsapp, room_label, category, title, description, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
      [
        id,
        prop.owner_id,
        prop.id,
        roomId,
        ctx?.userId ?? null,
        senderName,
        senderWhatsapp,
        resolvedRoomLabel,
        category,
        title,
        description,
      ]
    );

    try {
      await execute(
        `INSERT INTO notifications (id, owner_id, title, body, is_read)
         VALUES (?, ?, ?, ?, 0)`,
        [
          crypto.randomUUID(),
          prop.owner_id,
          `Komplain Baru: ${title}`,
          `${senderName}${resolvedRoomLabel ? ` (${resolvedRoomLabel})` : ""} mengirim komplain di ${prop.title} [${category}].`,
        ]
      );
    } catch {
      // ignore if notifications schema differs
    }

    emitRealtimeEvent("complaints", { entityId: id, ownerId: prop.owner_id });
    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengirim komplain";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
