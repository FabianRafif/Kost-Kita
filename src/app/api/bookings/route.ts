import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { ensureBookingKtpColumn, execute, query, queryOne, withTransaction } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import { deleteUploadedFileIfOwned } from "@/lib/storage-cleanup";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureBookingKtpColumn();

  if (ctx.owner) {
    const bookings = await query(
      `SELECT b.*, p.title AS property_title, r.name AS room_name, r.monthly_price
       FROM room_bookings b
       JOIN properties p ON p.id = b.property_id
       JOIN rooms r ON r.id = b.room_id
       WHERE b.owner_id = ?
       ORDER BY b.created_at DESC`,
      [ctx.owner.id]
    );
    return NextResponse.json({ bookings });
  }

  const bookings = await query(
    `SELECT b.*, p.title AS property_title, p.slug AS property_slug, p.city AS property_city,
            r.name AS room_name, r.monthly_price, r.qr_token, o.business_name
     FROM room_bookings b
     JOIN properties p ON p.id = b.property_id
     JOIN rooms r ON r.id = b.room_id
     JOIN owners o ON o.id = b.owner_id
     WHERE b.user_id = ?
     ORDER BY b.start_date ASC, b.created_at DESC`,
    [ctx.userId]
  );
  return NextResponse.json({ bookings });
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`booking:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak pengajuan. Coba lagi dalam ${rl.retryAfterSec} detik.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const ctx = await getCurrentUserContext();
    const body = await req.json();

    const propertyId = String(body.property_id ?? "");
    const roomId = String(body.room_id ?? "");
    const applicantName = String(body.applicant_name ?? "").trim();
    const applicantWhatsapp = String(body.applicant_whatsapp ?? "").trim();
    const startDate = String(body.start_date ?? "");
    const durationType = body.duration_type === "tahunan" ? "tahunan" : "bulanan";
    const durationCount = Math.max(1, Math.min(24, Number(body.duration_count ?? 1)));
    const notes = String(body.notes ?? "").trim();
    const ktpImageUrl = body.ktp_image_url ? String(body.ktp_image_url).trim() : null;

    if (!propertyId || !roomId || !applicantName || !applicantWhatsapp || !startDate) {
      return NextResponse.json(
        { error: "Kamar, nama lengkap, nomor WhatsApp, dan tanggal masuk wajib diisi." },
        { status: 400 }
      );
    }

    const room = await queryOne<{
      id: string;
      owner_id: string;
      name: string;
      owner_user_id: string;
      is_demo: number;
      owner_email: string;
    }>(
      `SELECT r.id, r.owner_id, r.name, o.user_id AS owner_user_id, p.is_demo, pr.email AS owner_email
       FROM rooms r
       JOIN properties p ON p.id = r.property_id
       JOIN owners o ON o.id = r.owner_id
       JOIN profiles pr ON pr.id = o.user_id
       WHERE r.id = ? AND r.property_id = ? AND r.deleted_at IS NULL
       LIMIT 1`,
      [roomId, propertyId]
    );

    if (!room) {
      return NextResponse.json({ error: "Kamar tidak ditemukan." }, { status: 404 });
    }

    if (room.is_demo || room.owner_email?.endsWith("@kostkita.demo")) {
      return NextResponse.json(
        { error: "Properti contoh (demo) tidak dapat dipesan." },
        { status: 400 }
      );
    }

    await ensureBookingKtpColumn();
    const id = crypto.randomUUID();
    await execute(
      `INSERT INTO room_bookings (id, property_id, room_id, owner_id, user_id, applicant_name, applicant_whatsapp, start_date, duration_type, duration_count, notes, ktp_image_url, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        id,
        propertyId,
        roomId,
        room.owner_id,
        ctx?.userId ?? null,
        applicantName,
        applicantWhatsapp,
        startDate,
        durationType,
        durationCount,
        notes,
        ktpImageUrl,
      ]
    );

    if (ctx?.userId && applicantWhatsapp) {
      const prof = await queryOne<{ phone: string | null }>(
        "SELECT phone FROM profiles WHERE id = ? LIMIT 1",
        [ctx.userId]
      );
      if (!prof?.phone?.trim()) {
        await execute("UPDATE profiles SET phone = ? WHERE id = ?", [
          applicantWhatsapp,
          ctx.userId,
        ]);
      }
    }

    await execute(
      `INSERT INTO notifications (id, user_id, title, body, type, link, is_read)
       VALUES (?, ?, ?, ?, 'booking', '/mitra/penghuni', 0)`,
      [
        crypto.randomUUID(),
        room.owner_user_id,
        `Pengajuan Sewa Baru: ${room.name}`,
        `${applicantName} mengajukan sewa mulai ${startDate} (${durationCount} ${durationType === "tahunan" ? "tahun" : "bulan"}).`,
      ]
    );
    emitRealtimeEvent("notifications", { ownerId: room.owner_id });
    emitRealtimeEvent("rooms", { ownerId: room.owner_id });

    return NextResponse.json({ ok: true, id }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengirim pengajuan sewa";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await ensureBookingKtpColumn();

  const { id, status } = await req.json();
  if (!id || !["approved", "rejected", "cancelled"].includes(status)) {
    return NextResponse.json({ error: "Parameter tidak valid" }, { status: 400 });
  }

  if (status === "cancelled") {
    const ownedBooking = await queryOne<{ id: string; owner_id: string; ktp_image_url: string | null }>(
      "SELECT id, owner_id, ktp_image_url FROM room_bookings WHERE id = ? AND user_id = ? LIMIT 1",
      [id, ctx.userId]
    );
    if (ownedBooking?.ktp_image_url) {
      await deleteUploadedFileIfOwned(ownedBooking.ktp_image_url);
    }
    await execute(
      "UPDATE room_bookings SET status = 'cancelled', ktp_image_url = NULL WHERE id = ? AND user_id = ?",
      [id, ctx.userId]
    );
    if (ownedBooking?.owner_id) {
      emitRealtimeEvent("rooms", { ownerId: ownedBooking.owner_id });
    }
    return NextResponse.json({ ok: true });
  }

  if (!ctx.owner) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const booking = await queryOne<{
    id: string;
    property_id: string;
    room_id: string;
    owner_id: string;
    user_id: string | null;
    applicant_name: string;
    applicant_whatsapp: string;
    start_date: string;
    monthly_price: number;
    room_name: string;
    qr_token: string | null;
    ktp_image_url: string | null;
  }>(
    `SELECT b.*, r.monthly_price, r.name AS room_name, r.qr_token
     FROM room_bookings b
     JOIN rooms r ON r.id = b.room_id
     WHERE b.id = ? AND b.owner_id = ?
     LIMIT 1`,
    [id, ctx.owner.id]
  );

  if (!booking) {
    return NextResponse.json({ error: "Pengajuan sewa tidak ditemukan" }, { status: 404 });
  }

  if (status === "rejected" && booking.ktp_image_url) {
    await deleteUploadedFileIfOwned(booking.ktp_image_url);
  }

  const qrToken = booking.qr_token || crypto.randomBytes(12).toString("hex");
  const startD = new Date(booking.start_date);
  const periodLabel = Number.isNaN(startD.getTime())
    ? new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" })
    : startD.toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  await withTransaction(async (conn) => {
    await conn.execute(
      status === "rejected"
        ? "UPDATE room_bookings SET status = ?, ktp_image_url = NULL WHERE id = ?"
        : "UPDATE room_bookings SET status = ? WHERE id = ?",
      [status, booking.id]
    );

    if (status === "approved") {
      if (!booking.qr_token) {
        await conn.execute("UPDATE rooms SET qr_token = ? WHERE id = ?", [qrToken, booking.room_id]);
      }

      const dueD = new Date(booking.start_date);
      dueD.setMonth(dueD.getMonth() + 1);
      const nextDueDate = Number.isNaN(dueD.getTime())
        ? new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10)
        : dueD.toISOString().slice(0, 10);

      await conn.execute(
        `INSERT INTO active_tenants (id, owner_id, property_id, room_id, tenant_name, tenant_whatsapp, check_in_date, next_due_date, ktp_image_url, monthly_rent, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
        [
          crypto.randomUUID(),
          booking.owner_id,
          booking.property_id,
          booking.room_id,
          booking.applicant_name,
          booking.applicant_whatsapp,
          booking.start_date,
          nextDueDate,
          booking.ktp_image_url ?? null,
          booking.monthly_price,
        ]
      );
      await conn.execute("UPDATE rooms SET is_available = 0 WHERE id = ?", [booking.room_id]);

      // Automatically create initial room bill if not yet created for this period
      const [existingBill] = await conn.query(
        "SELECT id FROM room_bills WHERE room_id = ? AND billing_period = ? LIMIT 1",
        [booking.room_id, periodLabel]
      );
      if ((existingBill as { id: string }[]).length === 0) {
        await conn.execute(
          `INSERT INTO room_bills (id, room_id, owner_id, tenant_name, tenant_whatsapp, billing_period, amount, due_date, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unpaid')`,
          [
            crypto.randomUUID(),
            booking.room_id,
            booking.owner_id,
            booking.applicant_name,
            booking.applicant_whatsapp,
            periodLabel,
            booking.monthly_price,
            booking.start_date,
          ]
        );
      }

      // Notify user with their unique QR payment link
      if (booking.user_id) {
        await conn.execute(
          `INSERT INTO notifications (id, user_id, title, body, type, link, is_read)
           VALUES (?, ?, ?, ?, 'booking_approved', ?, 0)`,
          [
            crypto.randomUUID(),
            booking.user_id,
            `Pengajuan Sewa Diterima: ${booking.room_name}`,
            `Silakan cek QR unik pembayaran kamar kamu di halaman tagihan atau Profil.`,
            `/tagihan/${qrToken}`,
          ]
        );
      }
    }
  });

  emitRealtimeEvent("rooms", { ownerId: ctx.owner.id });
  emitRealtimeEvent("notifications");
  return NextResponse.json({ ok: true, qr_token: status === "approved" ? qrToken : null });
}
