import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { ensureBookingKtpColumn, query, queryOne, withTransaction } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import { deleteUploadedFileIfOwned } from "@/lib/storage-cleanup";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await ensureBookingKtpColumn();

  const [tenants, rooms, bookings] = await Promise.all([
    query(
      `SELECT t.*, r.name AS room_name, r.room_type, p.title AS property_title
       FROM active_tenants t
       JOIN rooms r ON r.id = t.room_id
       JOIN properties p ON p.id = t.property_id
       WHERE t.owner_id = ?
       ORDER BY t.status ASC, t.created_at DESC`,
      [ctx.owner.id]
    ),
    query(
      `SELECT r.id, r.property_id, r.name, r.room_type, r.monthly_price, r.is_available, p.title AS property_title
       FROM rooms r
       JOIN properties p ON p.id = r.property_id
       WHERE r.owner_id = ? AND r.deleted_at IS NULL
       ORDER BY p.title ASC, r.name ASC`,
      [ctx.owner.id]
    ),
    query(
      `SELECT b.*, p.title AS property_title, r.name AS room_name, r.monthly_price, r.qr_token
       FROM room_bookings b
       JOIN properties p ON p.id = b.property_id
       JOIN rooms r ON r.id = b.room_id
       WHERE b.owner_id = ?
       ORDER BY b.created_at DESC`,
      [ctx.owner.id]
    ),
  ]);

  return NextResponse.json({ ownerId: ctx.owner.id, tenants, rooms, bookings });
}

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const roomId = String(body.room_id ?? "");
  const tenantName = String(body.tenant_name ?? "").trim();
  const tenantWhatsapp = String(body.tenant_whatsapp ?? "").trim();
  const checkInDate = String(body.check_in_date ?? "");
  const nextDueDate = body.next_due_date ? String(body.next_due_date) : null;
  const emergencyContact = String(body.emergency_contact ?? "").trim();
  const ktpImageUrl = body.ktp_image_url ? String(body.ktp_image_url) : null;
  const monthlyRent = Number(body.monthly_rent ?? 0);

  if (!roomId || !tenantName || !checkInDate) {
    return NextResponse.json(
      { error: "Kamar, nama penghuni, dan tanggal masuk wajib diisi." },
      { status: 400 }
    );
  }

  const room = await queryOne<{ id: string; property_id: string; monthly_price: number }>(
    "SELECT id, property_id, monthly_price FROM rooms WHERE id = ? AND owner_id = ? AND deleted_at IS NULL LIMIT 1",
    [roomId, ctx.owner.id]
  );
  if (!room) {
    return NextResponse.json({ error: "Kamar tidak ditemukan." }, { status: 404 });
  }

  const id = crypto.randomUUID();
  await withTransaction(async (conn) => {
    await conn.execute(
      `INSERT INTO active_tenants (id, owner_id, property_id, room_id, tenant_name, tenant_whatsapp, check_in_date, next_due_date, emergency_contact, ktp_image_url, monthly_rent, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        id,
        ctx.owner!.id,
        room.property_id,
        room.id,
        tenantName,
        tenantWhatsapp,
        checkInDate,
        nextDueDate,
        emergencyContact,
        ktpImageUrl,
        monthlyRent > 0 ? monthlyRent : room.monthly_price,
      ]
    );
    await conn.execute("UPDATE rooms SET is_available = 0 WHERE id = ?", [room.id]);
  });

  emitRealtimeEvent("rooms", { ownerId: ctx.owner.id });
  return NextResponse.json({ ok: true, id }, { status: 201 });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id, status } = await req.json();
  if (!id || !["active", "ended"].includes(status)) {
    return NextResponse.json({ error: "Parameter tidak valid" }, { status: 400 });
  }

  const tenant = await queryOne<{
    id: string;
    room_id: string;
    property_id: string;
    ktp_image_url: string | null;
  }>(
    "SELECT id, room_id, property_id, ktp_image_url FROM active_tenants WHERE id = ? AND owner_id = ? LIMIT 1",
    [id, ctx.owner.id]
  );
  if (!tenant) {
    return NextResponse.json({ error: "Data penghuni tidak ditemukan" }, { status: 404 });
  }

  if (status === "ended") {
    await ensureBookingKtpColumn();
    await deleteUploadedFileIfOwned(tenant.ktp_image_url);
    const bookingKtps = await query<{ id: string; ktp_image_url: string | null }>(
      "SELECT id, ktp_image_url FROM room_bookings WHERE room_id = ? AND owner_id = ? AND ktp_image_url IS NOT NULL",
      [tenant.room_id, ctx.owner.id]
    );
    for (const bk of bookingKtps) {
      await deleteUploadedFileIfOwned(bk.ktp_image_url);
    }
  }

  await withTransaction(async (conn) => {
    if (status === "ended") {
      await conn.execute(
        "UPDATE active_tenants SET status = 'ended', ktp_image_url = NULL WHERE id = ?",
        [tenant.id]
      );
      await conn.execute(
        "UPDATE room_bookings SET ktp_image_url = NULL WHERE room_id = ? AND owner_id = ? AND ktp_image_url IS NOT NULL",
        [tenant.room_id, ctx.owner!.id]
      );
      await conn.execute("UPDATE rooms SET is_available = 1 WHERE id = ?", [tenant.room_id]);
    } else {
      await conn.execute("UPDATE active_tenants SET status = 'active' WHERE id = ?", [tenant.id]);
      await conn.execute("UPDATE rooms SET is_available = 0 WHERE id = ?", [tenant.room_id]);
    }

    const [availRows] = await conn.query<{ cnt: number }[]>(
      "SELECT COUNT(*) AS cnt FROM rooms WHERE property_id = ? AND deleted_at IS NULL AND is_available = 1",
      [tenant.property_id]
    );
    await conn.execute("UPDATE properties SET available_rooms = ? WHERE id = ?", [
      Number(availRows[0]?.cnt ?? 0),
      tenant.property_id,
    ]);
  });

  emitRealtimeEvent("rooms", { ownerId: ctx.owner.id });
  emitRealtimeEvent("marketplace", { ownerId: ctx.owner.id });
  return NextResponse.json({ ok: true });
}
