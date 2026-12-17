import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query, queryOne } from "@/lib/db/mysql";
import { emitRealtimeEvent } from "@/lib/realtime/events";

export interface PropertyReviewRow {
  id: string;
  property_id: string;
  user_id: string | null;
  reviewer_name: string;
  room_name: string;
  rating: number;
  comment: string;
  is_verified_tenant: boolean;
  owner_reply: string | null;
  created_at: string;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const propertyId = String(searchParams.get("property_id") ?? "").trim();
  if (!propertyId) {
    return NextResponse.json({ error: "property_id wajib diisi." }, { status: 400 });
  }

  const reviews = await query<PropertyReviewRow>(
    `SELECT * FROM property_reviews
     WHERE property_id = ?
     ORDER BY is_verified_tenant DESC, created_at DESC`,
    [propertyId]
  );

  return NextResponse.json({ reviews });
}

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    if (!ctx?.userId) {
      return NextResponse.json(
        { error: "Silakan masuk/login terlebih dahulu untuk menulis ulasan." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const propertyId = String(body.property_id ?? "").trim();
    const rating = Number(body.rating ?? 0);
    const comment = String(body.comment ?? "").trim();
    const inputRoomName = String(body.room_name ?? "").trim();

    if (!propertyId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Rating harus antara 1 sampai 5 bintang." },
        { status: 400 }
      );
    }
    if (comment.length < 5) {
      return NextResponse.json(
        { error: "Ulasan minimal 5 karakter agar membantu calon penghuni lain." },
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

    // Cek apakah user pernah/sedang menyewa di kos ini (booking approved)
    const approvedBooking = await queryOne<{ room_name: string | null }>(
      `SELECT r.name AS room_name
       FROM room_bookings b
       LEFT JOIN rooms r ON r.id = b.room_id
       WHERE b.user_id = ? AND b.property_id = ? AND b.status = 'approved'
       ORDER BY b.created_at DESC
       LIMIT 1`,
      [ctx.userId, propertyId]
    ).catch(() => null);

    const isVerified = Boolean(approvedBooking);
    const reviewerName =
      String(ctx.profile?.full_name ?? "").trim() ||
      ctx.email.split("@")[0] ||
      "Penghuni Kos";
    const finalRoomName = inputRoomName || approvedBooking?.room_name || "";

    const existing = await queryOne<{ id: string }>(
      "SELECT id FROM property_reviews WHERE property_id = ? AND user_id = ? LIMIT 1",
      [propertyId, ctx.userId]
    );

    if (existing) {
      await execute(
        `UPDATE property_reviews
         SET reviewer_name = ?, room_name = ?, rating = ?, comment = ?, is_verified_tenant = ?
         WHERE id = ?`,
        [reviewerName, finalRoomName, rating, comment, isVerified, existing.id]
      );
    } else {
      await execute(
        `INSERT INTO property_reviews
         (id, property_id, user_id, reviewer_name, room_name, rating, comment, is_verified_tenant)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          crypto.randomUUID(),
          propertyId,
          ctx.userId,
          reviewerName,
          finalRoomName,
          rating,
          comment,
          isVerified,
        ]
      );
    }

    // Sinkronkan avg_rating & review_count di tabel properties
    const stats = await queryOne<{ avg_rating: string | number; total: string | number }>(
      "SELECT COALESCE(AVG(rating), 0) AS avg_rating, COUNT(*) AS total FROM property_reviews WHERE property_id = ?",
      [propertyId]
    );
    const avg = stats ? Math.round(Number(stats.avg_rating) * 10) / 10 : rating;
    const total = stats ? Number(stats.total) : 1;

    await execute(
      "UPDATE properties SET avg_rating = ?, review_count = ? WHERE id = ?",
      [avg, total, propertyId]
    );

    const reviews = await query<PropertyReviewRow>(
      `SELECT * FROM property_reviews
       WHERE property_id = ?
       ORDER BY is_verified_tenant DESC, created_at DESC`,
      [propertyId]
    );

    try {
      await execute(
        `INSERT INTO notifications (id, owner_id, title, body, is_read)
         VALUES (?, ?, ?, ?, 0)`,
        [
          crypto.randomUUID(),
          prop.owner_id,
          `Ulasan Baru (${rating}★) - ${prop.title}`,
          `${reviewerName} memberi rating ${rating} bintang: "${comment.slice(0, 80)}"`,
        ]
      );
    } catch {
      // ignore if notifications schema differs
    }

    emitRealtimeEvent("marketplace", { entityId: propertyId, ownerId: prop.owner_id });
    return NextResponse.json({ ok: true, reviews, avg_rating: avg, review_count: total }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyimpan ulasan";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
