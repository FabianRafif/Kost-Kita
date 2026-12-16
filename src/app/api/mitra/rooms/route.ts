import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { getMitraSubscriptionContext } from "@/lib/auth/mitra-data";
import { execute, query, queryOne, withTransaction } from "@/lib/db/mysql";
import { roomSchema } from "@/lib/validation/schemas";
import { checkRoomQuota } from "@/lib/domain/subscription";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import type { Property, Room, RoomImage } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const subCtx = await getMitraSubscriptionContext(ctx.owner.id);
  const [properties, rooms, roomImages] = await Promise.all([
    query<Property>(
      "SELECT * FROM properties WHERE owner_id = ? AND deleted_at IS NULL ORDER BY created_at DESC",
      [ctx.owner.id]
    ),
    query<Room & { property_title: string }>(
      `SELECT r.*, p.title AS property_title
       FROM rooms r
       JOIN properties p ON p.id = r.property_id
       WHERE r.owner_id = ? AND r.deleted_at IS NULL
       ORDER BY r.created_at DESC`,
      [ctx.owner.id]
    ),
    query<RoomImage>(
      "SELECT * FROM room_images WHERE owner_id = ? ORDER BY sort_order ASC",
      [ctx.owner.id]
    ),
  ]);

  return NextResponse.json({
    ownerId: ctx.owner.id,
    maxRooms: subCtx.maxRooms,
    properties,
    rooms: rooms.map((r) => ({
      ...r,
      is_available: Boolean(r.is_available),
      properties: { title: r.property_title },
      room_images: roomImages.filter((ri) => ri.room_id === r.id),
    })),
  });
}

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (ctx.owner.status === "suspended") {
      return NextResponse.json({ error: "Akun mitra sedang ditangguhkan" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = roomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data kamar tidak valid" },
        { status: 400 }
      );
    }

    const prop = await queryOne<{ id: string }>(
      "SELECT id FROM properties WHERE id = ? AND owner_id = ? AND deleted_at IS NULL LIMIT 1",
      [parsed.data.property_id, ctx.owner.id]
    );
    if (!prop) {
      return NextResponse.json(
        { error: "Properti tidak ditemukan atau bukan milik akun ini." },
        { status: 403 }
      );
    }

    const subCtx = await getMitraSubscriptionContext(ctx.owner.id);
    if (!subCtx.isActive) {
      return NextResponse.json(
        { error: "Langganan aktif diperlukan untuk menambahkan kamar." },
        { status: 403 }
      );
    }

    const quota = checkRoomQuota(subCtx.roomCount, subCtx.maxRooms);
    if (!quota.allowed) {
      return NextResponse.json(
        { error: quota.message, code: "QUOTA_EXCEEDED" },
        { status: 403 }
      );
    }

    const roomId = crypto.randomUUID();
    const qrToken = crypto.randomBytes(12).toString("hex");
    const d = parsed.data;

    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO rooms (
          id, property_id, owner_id, name, room_type, monthly_price, yearly_price,
          size_sqm, bathroom_type, is_available, description, qr_token
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          roomId,
          d.property_id,
          ctx.owner!.id,
          d.name,
          d.room_type,
          d.monthly_price,
          d.yearly_price ?? null,
          d.size_sqm,
          d.bathroom_type,
          d.is_available ? 1 : 0,
          d.description ?? "",
          qrToken,
        ]
      );

      for (const fid of d.facility_ids) {
        await conn.execute(
          "INSERT INTO room_facilities (id, room_id, facility_id) VALUES (?, ?, ?)",
          [crypto.randomUUID(), roomId, fid]
        );
      }

      if (Array.isArray(body.images)) {
        for (let idx = 0; idx < body.images.length; idx++) {
          const img = body.images[idx];
          await conn.execute(
            "INSERT INTO room_images (id, room_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [
              crypto.randomUUID(),
              roomId,
              ctx.owner!.id,
              img.image_url,
              img.storage_path ?? "",
              img.file_size_bytes ?? 0,
              img.is_primary ? 1 : 0,
              img.sort_order ?? idx,
            ]
          );
        }
      }
    });

    if (subCtx.maxRooms > 0 && subCtx.roomCount + 1 >= subCtx.maxRooms) {
      await execute(
        "INSERT INTO notifications (id, user_id, title, body, type, link) VALUES (?, ?, ?, ?, 'quota_full', '/mitra/langganan')",
        [
          crypto.randomUUID(),
          ctx.userId,
          "Kuota Kamar Penuh",
          `Kuota kamar kamu telah mencapai batas maksimal ${subCtx.maxRooms} kamar. Upgrade paket untuk menambah kamar.`,
        ]
      );
    }

    emitRealtimeEvent("rooms", { entityId: d.property_id, ownerId: ctx.owner.id });
    emitRealtimeEvent("marketplace", { entityId: d.property_id, ownerId: ctx.owner.id });

    const created = await queryOne<Room>("SELECT * FROM rooms WHERE id = ?", [roomId]);
    return NextResponse.json({ room: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id, is_available } = await req.json();
  await execute(
    "UPDATE rooms SET is_available = ? WHERE id = ? AND owner_id = ?",
    [is_available ? 1 : 0, id, ctx.owner.id]
  );

  emitRealtimeEvent("rooms", { entityId: id, ownerId: ctx.owner.id });
  emitRealtimeEvent("marketplace", { ownerId: ctx.owner.id });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id wajib diisi" }, { status: 400 });

  await execute(
    "UPDATE rooms SET deleted_at = NOW() WHERE id = ? AND owner_id = ?",
    [id, ctx.owner.id]
  );

  emitRealtimeEvent("rooms", { entityId: id, ownerId: ctx.owner.id });
  emitRealtimeEvent("marketplace", { ownerId: ctx.owner.id });
  return NextResponse.json({ ok: true });
}
