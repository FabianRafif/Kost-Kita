import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext, isAdminRole } from "@/lib/auth/session";
import { execute, query, queryOne, withTransaction } from "@/lib/db/mysql";
import { logAuditEvent } from "@/lib/audit";
import { syncMitraProspectStatus } from "@/lib/prospects";
import type { Package } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [owners, packages] = await Promise.all([
    query<{
      id: string;
      user_id: string;
      business_name: string;
      whatsapp_number: string;
      address: string;
      city: string;
      bank_name: string;
      bank_account_number: string;
      bank_account_holder: string;
      status: "active" | "suspended";
      suspended_reason: string | null;
      created_at: string;
      full_name: string;
      email: string;
      sub_status: string | null;
      sub_end_date: string | null;
      pkg_id: string | null;
      pkg_name: string | null;
      property_count: number;
      room_count: number;
    }>(
      `SELECT o.*, p.full_name, p.email,
              s.subscription_status AS sub_status, s.end_date AS sub_end_date,
              pkg.id AS pkg_id, pkg.name AS pkg_name,
              (SELECT COUNT(*) FROM properties pr WHERE pr.owner_id = o.id AND pr.deleted_at IS NULL) AS property_count,
              (SELECT COUNT(*) FROM rooms rm WHERE rm.owner_id = o.id AND rm.deleted_at IS NULL) AS room_count
       FROM owners o
       JOIN profiles p ON p.id = o.user_id
       LEFT JOIN subscriptions s ON s.owner_id = o.id AND s.subscription_status = 'active'
       LEFT JOIN packages pkg ON pkg.id = s.package_id
       ORDER BY o.created_at DESC`
    ),
    query<Package>("SELECT * FROM packages WHERE is_active = 1 ORDER BY sort_order ASC"),
  ]);

  return NextResponse.json({
    packages,
    owners: owners.map((o) => ({
      ...o,
      property_count: Number(o.property_count ?? 0),
      room_count: Number(o.room_count ?? 0),
      profiles: { full_name: o.full_name, email: o.email },
      subscriptions: o.sub_status
        ? [
            {
              package_id: o.pkg_id,
              subscription_status: o.sub_status,
              end_date: o.sub_end_date,
              packages: { name: o.pkg_name ?? "" },
            },
          ]
        : [],
    })),
  });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();

  if (body.action === "update_details") {
    const ownerId = String(body.id ?? "");
    const businessName = String(body.business_name ?? "").trim();
    const whatsappNumber = String(body.whatsapp_number ?? "").trim();
    const address = String(body.address ?? "").trim();
    const city = String(body.city ?? "").trim();

    if (!ownerId || !businessName) {
      return NextResponse.json({ error: "ID mitra dan nama usaha wajib diisi." }, { status: 400 });
    }

    await execute(
      "UPDATE owners SET business_name = ?, whatsapp_number = ?, address = ?, city = ? WHERE id = ?",
      [businessName, whatsappNumber, address, city, ownerId]
    );
    await execute(
      "UPDATE property_brands SET brand_name = ?, whatsapp_number = ?, address = ?, city = ? WHERE owner_id = ?",
      [businessName, whatsappNumber, address, city, ownerId]
    );

    await logAuditEvent({
      actorId: ctx.userId,
      action: "FACILITATE_MITRA_DETAILS",
      entityType: "owner",
      entityId: ownerId,
      metadata: { businessName, city, address },
    });

    const ownerInfo = await queryOne<{ whatsapp_number: string; business_name: string }>(
      "SELECT whatsapp_number, business_name FROM owners WHERE id = ? LIMIT 1",
      [ownerId]
    );
    if (ownerInfo) {
      await syncMitraProspectStatus({
        whatsappNumber: ownerInfo.whatsapp_number,
        businessName: ownerInfo.business_name,
        nextStatus: "berlangganan",
      });
    }

    return NextResponse.json({ ok: true });
  }

  if (ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Hanya Admin Pusat yang dapat mengubah paket atau status mitra." }, { status: 403 });
  }

  if (body.action === "assign_package") {
    const ownerId = String(body.id ?? "");
    const packageId = String(body.package_id ?? "");
    const billingCycle = body.billing_cycle === "yearly" ? "yearly" : "monthly";
    const days = billingCycle === "yearly" ? 365 : 30;

    const pkg = await queryOne<{ id: string }>("SELECT id FROM packages WHERE id = ? LIMIT 1", [
      packageId,
    ]);
    if (!ownerId || !pkg) {
      return NextResponse.json({ error: "Mitra atau paket tidak valid." }, { status: 400 });
    }

    const endDate = new Date(Date.now() + days * 86400 * 1000).toISOString();

    await withTransaction(async (conn) => {
      await conn.execute(
        "UPDATE subscriptions SET subscription_status = 'expired' WHERE owner_id = ? AND subscription_status = 'active'",
        [ownerId]
      );
      await conn.execute(
        `INSERT INTO subscriptions (id, owner_id, package_id, billing_cycle, start_date, end_date, subscription_status, payment_status)
         VALUES (?, ?, ?, ?, NOW(), ?, 'active', 'approved')`,
        [crypto.randomUUID(), ownerId, packageId, billingCycle, endDate]
      );
    });

    await logAuditEvent({
      actorId: ctx.userId,
      action: "ASSIGN_PACKAGE",
      entityType: "owner",
      entityId: ownerId,
      metadata: { packageId, billingCycle },
    });

    const ownerInfo = await queryOne<{ whatsapp_number: string; business_name: string }>(
      "SELECT whatsapp_number, business_name FROM owners WHERE id = ? LIMIT 1",
      [ownerId]
    );
    if (ownerInfo) {
      await syncMitraProspectStatus({
        whatsappNumber: ownerInfo.whatsapp_number,
        businessName: ownerInfo.business_name,
        nextStatus: "berlangganan",
      });
    }

    return NextResponse.json({ ok: true });
  }

  const { id, status, suspended_reason } = body;
  await execute(
    "UPDATE owners SET status = ?, suspended_reason = ? WHERE id = ?",
    [status === "suspended" ? "suspended" : "active", suspended_reason ?? null, id]
  );

  await logAuditEvent({
    actorId: ctx.userId,
    action: status === "suspended" ? "SUSPEND_MITRA" : "ACTIVATE_MITRA",
    entityType: "owner",
    entityId: String(id ?? ""),
    metadata: { suspended_reason: suspended_reason ?? null },
  });

  return NextResponse.json({ ok: true });
}
