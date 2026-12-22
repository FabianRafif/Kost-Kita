import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { queryOne, withTransaction } from "@/lib/db/mysql";
import { verifyPaymentSchema } from "@/lib/validation/schemas";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import { syncMitraProspectStatus } from "@/lib/prospects";
import type { RowDataPacket } from "mysql2/promise";

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    if (!ctx || ctx.role !== "super_admin") {
      return NextResponse.json(
        { error: "Forbidden: Hanya Super Admin yang berwenang." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = verifyPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data verifikasi tidak valid" },
        { status: 400 }
      );
    }

    const { payment_id, decision, reason } = parsed.data;

    if (decision === "rejected" && !reason?.trim()) {
      return NextResponse.json({ error: "Alasan penolakan wajib diisi." }, { status: 400 });
    }

    let targetOwnerId = "";
    let newSubId = "";

    await withTransaction(async (conn) => {
      const [payRows] = await conn.query<RowDataPacket[]>(
        "SELECT * FROM payments WHERE id = ? FOR UPDATE",
        [payment_id]
      );
      const payment = payRows[0];
      if (!payment) throw new Error("Data pembayaran tidak ditemukan.");
      if (payment.status !== "waiting_verification") {
        throw new Error("Pembayaran tidak dalam status waiting_verification.");
      }

      targetOwnerId = payment.owner_id;

      const [ownerRows] = await conn.query<RowDataPacket[]>(
        "SELECT user_id FROM owners WHERE id = ? LIMIT 1",
        [payment.owner_id]
      );
      const ownerUserId = ownerRows[0]?.user_id;

      if (decision === "approved") {
        const [pkgRows] = await conn.query<RowDataPacket[]>(
          "SELECT name FROM packages WHERE id = ? LIMIT 1",
          [payment.package_id]
        );
        const pkgName = pkgRows[0]?.name ?? "Mitra";

        // Cancel existing active subscription
        const [oldSubRows] = await conn.query<RowDataPacket[]>(
          "SELECT id, package_id FROM subscriptions WHERE owner_id = ? AND subscription_status = 'active' FOR UPDATE",
          [payment.owner_id]
        );
        const oldSub = oldSubRows[0];
        if (oldSub) {
          await conn.execute(
            "UPDATE subscriptions SET subscription_status = 'cancelled' WHERE id = ?",
            [oldSub.id]
          );
        }

        // Create new active subscription
        newSubId = crypto.randomUUID();
        const days = payment.billing_cycle === "yearly" ? 365 : 30;
        const startDate = new Date();
        const endDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

        await conn.execute(
          `INSERT INTO subscriptions (
            id, owner_id, package_id, billing_cycle, start_date, end_date,
            subscription_status, payment_status
          ) VALUES (?, ?, ?, ?, ?, ?, 'active', 'approved')`,
          [newSubId, payment.owner_id, payment.package_id, payment.billing_cycle, startDate, endDate]
        );

        await conn.execute(
          "UPDATE payments SET status = 'approved', subscription_id = ? WHERE id = ?",
          [newSubId, payment.id]
        );

        await conn.execute(
          "INSERT INTO payment_verifications (id, payment_id, verified_by, decision, reason) VALUES (?, ?, ?, 'approved', ?)",
          [crypto.randomUUID(), payment.id, ctx.userId, reason || "Pembayaran QRIS terverifikasi"]
        );

        await conn.execute(
          "INSERT INTO subscription_history (id, subscription_id, owner_id, previous_package_id, new_package_id, action, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          [
            crypto.randomUUID(),
            newSubId,
            payment.owner_id,
            oldSub?.package_id ?? null,
            payment.package_id,
            oldSub ? "upgraded_or_renewed" : "activated",
            reason || "Pembayaran QRIS terverifikasi",
            ctx.userId,
          ]
        );

        // Publish owner properties & brand
        await conn.execute(
          "UPDATE properties SET is_published = 1 WHERE owner_id = ? AND deleted_at IS NULL",
          [payment.owner_id]
        );
        await conn.execute(
          "UPDATE property_brands SET is_published = 1 WHERE owner_id = ?",
          [payment.owner_id]
        );

        if (ownerUserId) {
          await conn.execute(
            "INSERT INTO notifications (id, user_id, title, body, type, link) VALUES (?, ?, ?, ?, 'payment_approved', '/mitra/langganan')",
            [
              crypto.randomUUID(),
              ownerUserId,
              "Pembayaran QRIS Disetujui",
              `Paket ${pkgName} kamu kini aktif! Properti kamu telah dipublikasikan di marketplace.`,
            ]
          );
        }

        await conn.execute(
          "INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata) VALUES (?, ?, 'approve_qris_payment', 'payments', ?, ?)",
          [
            crypto.randomUUID(),
            ctx.userId,
            payment.id,
            JSON.stringify({ invoice_number: payment.invoice_number, amount: payment.amount, subscription_id: newSubId }),
          ]
        );
      } else {
        await conn.execute("UPDATE payments SET status = 'rejected' WHERE id = ?", [payment.id]);
        await conn.execute(
          "INSERT INTO payment_verifications (id, payment_id, verified_by, decision, reason) VALUES (?, ?, ?, 'rejected', ?)",
          [crypto.randomUUID(), payment.id, ctx.userId, reason]
        );

        if (ownerUserId) {
          await conn.execute(
            "INSERT INTO notifications (id, user_id, title, body, type, link) VALUES (?, ?, ?, ?, 'payment_rejected', '/mitra/pembayaran')",
            [
              crypto.randomUUID(),
              ownerUserId,
              "Pembayaran QRIS Ditolak",
              `Invoice ${payment.invoice_number} ditolak. Alasan: ${reason}`,
            ]
          );
        }

        await conn.execute(
          "INSERT INTO audit_logs (id, actor_id, action, entity_type, entity_id, metadata) VALUES (?, ?, 'reject_qris_payment', 'payments', ?, ?)",
          [
            crypto.randomUUID(),
            ctx.userId,
            payment.id,
            JSON.stringify({ invoice_number: payment.invoice_number, reason }),
          ]
        );
      }
    });

    if (decision === "approved" && targetOwnerId) {
      const ownerInfo = await queryOne<{ whatsapp_number: string; business_name: string }>(
        "SELECT whatsapp_number, business_name FROM owners WHERE id = ? LIMIT 1",
        [targetOwnerId]
      );
      if (ownerInfo) {
        await syncMitraProspectStatus({
          whatsappNumber: ownerInfo.whatsapp_number,
          businessName: ownerInfo.business_name,
          nextStatus: "berlangganan",
        });
      }
    }

    // Broadcast live realtime updates!
    emitRealtimeEvent("payments", { entityId: payment_id, ownerId: targetOwnerId });
    emitRealtimeEvent("subscriptions", { ownerId: targetOwnerId });
    emitRealtimeEvent("marketplace", { ownerId: targetOwnerId });
    emitRealtimeEvent("notifications", { ownerId: targetOwnerId });

    return NextResponse.json({ ok: true, subscriptionId: newSubId || undefined });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
