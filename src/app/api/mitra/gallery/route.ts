import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { queryOne, withTransaction } from "@/lib/db/mysql";

export async function PUT(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { room_id, images } = await req.json();
  const room = await queryOne<{ id: string }>(
    "SELECT id FROM rooms WHERE id = ? AND owner_id = ? AND deleted_at IS NULL LIMIT 1",
    [room_id, ctx.owner.id]
  );

  if (!room) {
    return NextResponse.json({ error: "Kamar tidak ditemukan" }, { status: 404 });
  }

  await withTransaction(async (conn) => {
    await conn.execute("DELETE FROM room_images WHERE room_id = ? AND owner_id = ?", [
      room_id,
      ctx.owner!.id,
    ]);
    if (Array.isArray(images)) {
      for (let idx = 0; idx < images.length; idx++) {
        const img = images[idx];
        await conn.execute(
          "INSERT INTO room_images (id, room_id, owner_id, image_url, storage_path, file_size_bytes, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          [
            crypto.randomUUID(),
            room_id,
            ctx.owner!.id,
            img.image_url,
            img.storage_path ?? "",
            img.file_size_bytes ?? 0,
            img.is_primary ? 1 : 0,
            idx,
          ]
        );
      }
    }
  });

  return NextResponse.json({ ok: true });
}
