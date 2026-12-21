import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query, queryOne } from "@/lib/db/mysql";
import { createPaymentSchema, submitProofSchema } from "@/lib/validation/schemas";
import { computeInvoiceAmount, generateInvoiceNumber } from "@/lib/domain/subscription";
import { emitRealtimeEvent } from "@/lib/realtime/events";
import type { Package, Payment, QrisConfig } from "@/types/database";
import type { RowDataPacket } from "mysql2/promise";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [payments, qrisSetting] = await Promise.all([
    query<Payment & { pkg_name: string; pkg_max_rooms: number }>(
      `SELECT p.*, pkg.name AS pkg_name, pkg.max_rooms AS pkg_max_rooms
       FROM payments p
       JOIN packages pkg ON pkg.id = p.package_id
       WHERE p.owner_id = ?
       ORDER BY p.created_at DESC`,
      [ctx.owner.id]
    ),
    queryOne<{ setting_value: string | QrisConfig }>(
      "SELECT setting_value FROM platform_settings WHERE setting_key = 'qris_config' LIMIT 1"
    ),
  ]);

  const qrisConfig =
    typeof qrisSetting?.setting_value === "string"
      ? JSON.parse(qrisSetting.setting_value)
      : qrisSetting?.setting_value ?? null;

  return NextResponse.json({
    ownerId: ctx.owner.id,
    qrisConfig,
    payments: payments.map((p) => ({
      ...p,
      packages: {
        id: p.package_id,
        name: p.pkg_name,
        max_rooms: p.pkg_max_rooms,
      },
    })),
  });
}

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json();
    const parsed = createPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data paket tidak valid" },
        { status: 400 }
      );
    }

    const pkg = await queryOne<Package>(
      "SELECT * FROM packages WHERE id = ? AND is_active = 1 LIMIT 1",
      [parsed.data.package_id]
    );
    if (!pkg) {
      return NextResponse.json({ error: "Paket tidak ditemukan atau nonaktif" }, { status: 404 });
    }

    const existingOpen = await queryOne<Payment>(
      "SELECT * FROM payments WHERE owner_id = ? AND status IN ('pending_payment', 'waiting_verification') LIMIT 1",
      [ctx.owner.id]
    );

    if (existingOpen) {
      return NextResponse.json(
        {
          error:
            "Kamu masih memiliki invoice pembayaran yang belum selesai. Selesaikan atau batalkan terlebih dahulu.",
          existingPayment: existingOpen,
        },
        { status: 409 }
      );
    }

    const paymentId = crypto.randomUUID();
    const baseAmount = computeInvoiceAmount(pkg, parsed.data.billing_cycle);
    const uniqueCode = baseAmount > 0 ? Math.floor(100 + Math.random() * 900) : 0;
    const amount = baseAmount + uniqueCode;
    const invoiceNumber = generateInvoiceNumber();
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await execute(
      `INSERT INTO payments (
        id, owner_id, package_id, billing_cycle, invoice_number, amount,
        payment_method, status, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'qris_manual', 'pending_payment', ?)`,
      [paymentId, ctx.owner.id, pkg.id, parsed.data.billing_cycle, invoiceNumber, amount, expiresAt]
    );

    const payment = await queryOne<Payment>("SELECT * FROM payments WHERE id = ?", [paymentId]);
    return NextResponse.json({ payment }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json();
    const parsed = submitProofSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Bukti pembayaran tidak valid" },
        { status: 400 }
      );
    }

    const existing = await queryOne<Payment>(
      "SELECT * FROM payments WHERE id = ? AND owner_id = ? AND status IN ('pending_payment', 'waiting_verification') LIMIT 1",
      [parsed.data.payment_id, ctx.owner.id]
    );
    if (!existing) {
      return NextResponse.json({ error: "Invoice tidak ditemukan" }, { status: 404 });
    }

    // Update ONLY proof_url, notes, and status = 'waiting_verification' (NEVER 'approved'!)
    await execute(
      "UPDATE payments SET proof_url = ?, payment_notes = ?, status = 'waiting_verification' WHERE id = ? AND owner_id = ?",
      [parsed.data.proof_url, parsed.data.payment_notes ?? "", existing.id, ctx.owner.id]
    );

    // Notify Super Admins
    const admins = await query<RowDataPacket>(
      "SELECT user_id FROM user_roles WHERE role = 'super_admin'"
    );
    for (const admin of admins) {
      await execute(
        "INSERT INTO notifications (id, user_id, title, body, type, link) VALUES (?, ?, ?, ?, 'payment_submitted', '/admin/pembayaran')",
        [
          crypto.randomUUID(),
          admin.user_id,
          "Pembayaran QRIS Baru",
          `${ctx.owner.business_name} mengunggah bukti pembayaran untuk invoice ${existing.invoice_number}.`,
        ]
      );
    }

    emitRealtimeEvent("payments", { entityId: existing.id, ownerId: ctx.owner.id });
    const updated = await queryOne<Payment>("SELECT * FROM payments WHERE id = ?", [existing.id]);
    return NextResponse.json({ payment: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
