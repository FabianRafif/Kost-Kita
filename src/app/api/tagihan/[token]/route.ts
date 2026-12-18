import { NextResponse } from "next/server";
import crypto from "crypto";
import { execute, query, queryOne } from "@/lib/db/mysql";
import type { RoomBill } from "@/types/database";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!token) {
    return NextResponse.json({ error: "Token QR tidak valid" }, { status: 400 });
  }

  const room = await queryOne<{
    id: string;
    name: string;
    room_type: string;
    monthly_price: number;
    qr_token: string;
    property_title: string;
    property_address: string;
    property_city: string;
    business_name: string;
    whatsapp_number: string;
    bank_name: string;
    bank_account_number: string;
    bank_account_holder: string;
  }>(
    `SELECT r.id, r.name, r.room_type, r.monthly_price, r.qr_token,
            p.title AS property_title, p.address AS property_address, p.city AS property_city,
            o.business_name, o.whatsapp_number, o.bank_name, o.bank_account_number, o.bank_account_holder
     FROM rooms r
     JOIN properties p ON p.id = r.property_id
     JOIN owners o ON o.id = r.owner_id
     WHERE r.qr_token = ? AND r.deleted_at IS NULL
     LIMIT 1`,
    [token]
  );

  if (!room) {
    return NextResponse.json({ error: "Kamar atau QR tidak ditemukan" }, { status: 404 });
  }

  const bills = await query<RoomBill>(
    `SELECT * FROM room_bills WHERE room_id = ? ORDER BY created_at DESC`,
    [room.id]
  );

  return NextResponse.json({ room, bills });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const room = await queryOne<{ id: string; owner_id: string; name: string }>(
      "SELECT id, owner_id, name FROM rooms WHERE qr_token = ? AND deleted_at IS NULL LIMIT 1",
      [token]
    );
    if (!room) {
      return NextResponse.json({ error: "Kamar tidak ditemukan" }, { status: 404 });
    }

    const formData = await req.formData();
    const billId = String(formData.get("bill_id") ?? "");
    const paymentNotes = String(formData.get("payment_notes") ?? "").trim();
    const file = formData.get("file") as File | null;

    if (!billId) {
      return NextResponse.json({ error: "ID tagihan tidak valid" }, { status: 400 });
    }

    const bill = await queryOne<{ id: string }>(
      "SELECT id FROM room_bills WHERE id = ? AND room_id = ? LIMIT 1",
      [billId, room.id]
    );
    if (!bill) {
      return NextResponse.json({ error: "Tagihan tidak ditemukan" }, { status: 404 });
    }

    let proofUrl: string | null = null;
    if (file && file.size > 0) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        return NextResponse.json(
          { error: "Format bukti transfer harus JPG, PNG, atau WebP" },
          { status: 400 }
        );
      }
      if (file.size > MAX_SIZE_BYTES) {
        return NextResponse.json({ error: "Ukuran file maksimal 5MB" }, { status: 400 });
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      proofUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
    }

    await execute(
      `UPDATE room_bills
       SET status = 'waiting_confirmation',
           payment_notes = ?,
           proof_url = COALESCE(?, proof_url)
       WHERE id = ? AND room_id = ?`,
      [paymentNotes, proofUrl, billId, room.id]
    );

    try {
      await execute(
        `INSERT INTO notifications (id, owner_id, title, body, is_read)
         VALUES (?, ?, ?, ?, 0)`,
        [
          crypto.randomUUID(),
          room.owner_id,
          `Konfirmasi Transfer - ${room.name}`,
          `Penghuni mengunggah bukti transfer${paymentNotes ? `: ${paymentNotes}` : "."}`,
        ]
      );
    } catch {
      // ignore if notifications schema differs
    }

    return NextResponse.json({ ok: true, proof_url: proofUrl });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengirim konfirmasi pembayaran";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
