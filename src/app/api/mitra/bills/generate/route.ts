import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query } from "@/lib/db/mysql";

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const now = new Date();
  const defaultPeriod = now.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
  const billingPeriod = String(body.billing_period ?? defaultPeriod).trim();
  const dueDate =
    body.due_date ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-25`;

  // Find all occupied rooms (either has an active_tenant OR is_available = 0)
  const occupiedRooms = await query<{
    room_id: string;
    monthly_price: number;
    tenant_name: string | null;
    tenant_whatsapp: string | null;
    monthly_rent: number | null;
  }>(
    `SELECT r.id AS room_id, r.monthly_price,
            t.tenant_name, t.tenant_whatsapp, t.monthly_rent
     FROM rooms r
     LEFT JOIN active_tenants t ON t.room_id = r.id AND t.status = 'active'
     WHERE r.owner_id = ? AND r.deleted_at IS NULL
       AND (r.is_available = 0 OR t.id IS NOT NULL)`,
    [ctx.owner.id]
  );

  if (occupiedRooms.length === 0) {
    return NextResponse.json(
      { error: "Belum ada kamar terisi atau penghuni aktif." },
      { status: 400 }
    );
  }

  let createdCount = 0;
  for (const r of occupiedRooms) {
    const existing = await query<{ id: string }>(
      "SELECT id FROM room_bills WHERE room_id = ? AND billing_period = ? LIMIT 1",
      [r.room_id, billingPeriod]
    );
    if (existing.length > 0) continue;

    await execute(
      `INSERT INTO room_bills (id, room_id, owner_id, tenant_name, tenant_whatsapp, billing_period, amount, due_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unpaid')`,
      [
        crypto.randomUUID(),
        r.room_id,
        ctx.owner.id,
        r.tenant_name ?? "Penghuni Kamar",
        r.tenant_whatsapp ?? "",
        billingPeriod,
        r.monthly_rent && r.monthly_rent > 0 ? r.monthly_rent : r.monthly_price,
        dueDate,
      ]
    );
    createdCount++;
  }

  return NextResponse.json({
    ok: true,
    createdCount,
    billingPeriod,
    skippedCount: occupiedRooms.length - createdCount,
  });
}
