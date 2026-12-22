import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, queryOne } from "@/lib/db/mysql";
import { inquirySchema } from "@/lib/validation/schemas";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`inquiry:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak permintaan. Coba lagi dalam ${rl.retryAfterSec} detik.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const parsed = inquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid" },
        { status: 400 }
      );
    }

    const ctx = await getCurrentUserContext();
    const prop = await queryOne<{ id: string; owner_id: string; title: string }>(
      "SELECT id, owner_id, title FROM properties WHERE id = ? AND deleted_at IS NULL LIMIT 1",
      [parsed.data.property_id]
    );

    if (!prop) {
      return NextResponse.json({ error: "Properti tidak ditemukan" }, { status: 404 });
    }

    await execute(
      "INSERT INTO inquiries (id, property_id, room_id, owner_id, user_id, sender_name, sender_whatsapp, message, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new')",
      [
        crypto.randomUUID(),
        prop.id,
        parsed.data.room_id ?? null,
        prop.owner_id,
        ctx?.userId ?? null,
        parsed.data.sender_name,
        parsed.data.sender_whatsapp,
        parsed.data.message,
      ]
    );

    await execute(
      "UPDATE properties SET whatsapp_clicks = whatsapp_clicks + 1 WHERE id = ?",
      [prop.id]
    );

    const owner = await queryOne<{ user_id: string }>(
      "SELECT user_id FROM owners WHERE id = ? LIMIT 1",
      [prop.owner_id]
    );

    if (owner?.user_id) {
      await execute(
        "INSERT INTO notifications (id, user_id, title, body, type, link) VALUES (?, ?, ?, ?, 'new_inquiry', '/mitra/penyewa')",
        [
          crypto.randomUUID(),
          owner.user_id,
          "Calon Penyewa Baru",
          `${parsed.data.sender_name} tertarik dengan ${prop.title}.`,
        ]
      );
      emitRealtimeEvent("notifications", { ownerId: prop.owner_id });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
