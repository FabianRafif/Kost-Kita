import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query, queryOne } from "@/lib/db/mysql";
import type { RoomBill } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [bills, rooms] = await Promise.all([
    query<
      RoomBill & {
        room_name: string;
        room_qr_token: string | null;
        property_title: string;
      }
    >(
      `SELECT b.*, r.name AS room_name, r.qr_token AS room_qr_token, p.title AS property_title
       FROM room_bills b
       JOIN rooms r ON r.id = b.room_id
       JOIN properties p ON p.id = r.property_id
       WHERE b.owner_id = ? AND r.deleted_at IS NULL
       ORDER BY b.created_at DESC`,
      [ctx.owner.id]
    ),
    query<{
      id: string;
      name: string;
      room_type: string;
      monthly_price: number;
      qr_token: string | null;
      property_title: string;
    }>(
      `SELECT r.id, r.name, r.room_type, r.monthly_price, r.qr_token, p.title AS property_title
       FROM rooms r
       JOIN properties p ON p.id = r.property_id
       WHERE r.owner_id = ? AND r.deleted_at IS NULL
       ORDER BY p.title ASC, r.name ASC`,
      [ctx.owner.id]
    ),
  ]);

  return NextResponse.json({
    owner: ctx.owner,
    bills,
    rooms,
  });
}

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const roomId = String(body.room_id ?? "");
  const tenantName = String(body.tenant_name ?? "").trim();
  const tenantWhatsapp = String(body.tenant_whatsapp ?? "").trim();
  const billingPeriod = String(body.billing_period ?? "").trim();
  const amount = Number(body.amount ?? 0);
  const dueDate = body.due_date ? String(body.due_date) : null;

  if (!roomId || !billingPeriod || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { error: "Kamar, periode tagihan, dan nominal wajib diisi dengan benar." },
      { status: 400 }
    );
  }

  const room = await queryOne<{ id: string }>(
    "SELECT id FROM rooms WHERE id = ? AND owner_id = ? AND deleted_at IS NULL LIMIT 1",
    [roomId, ctx.owner.id]
  );
  if (!room) {
    return NextResponse.json({ error: "Kamar tidak ditemukan." }, { status: 404 });
  }

  const id = crypto.randomUUID();
  await execute(
    `INSERT INTO room_bills (id, room_id, owner_id, tenant_name, tenant_whatsapp, billing_period, amount, due_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unpaid')`,
    [id, roomId, ctx.owner.id, tenantName, tenantWhatsapp, billingPeriod, amount, dueDate]
  );

  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const id = String(body.id ?? "");
  const status = String(body.status ?? "");

  if (!id || !["unpaid", "waiting_confirmation", "paid"].includes(status)) {
    return NextResponse.json({ error: "Parameter tidak valid." }, { status: 400 });
  }

  await execute(
    `UPDATE room_bills
     SET status = ?, paid_at = ${status === "paid" ? "NOW()" : "NULL"}
     WHERE id = ? AND owner_id = ?`,
    [status, id, ctx.owner.id]
  );

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json({ error: "ID tagihan wajib diisi." }, { status: 400 });
  }

  await execute("DELETE FROM room_bills WHERE id = ? AND owner_id = ?", [id, ctx.owner.id]);
  return NextResponse.json({ ok: true });
}
