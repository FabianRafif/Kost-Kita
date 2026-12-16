import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { query } from "@/lib/db/mysql";
import type { Payment } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const rows = await query<Payment & { pkg_name: string; business_name: string }>(
    `SELECT p.*, pkg.name AS pkg_name, o.business_name
     FROM payments p
     JOIN packages pkg ON pkg.id = p.package_id
     JOIN owners o ON o.id = p.owner_id
     ORDER BY p.created_at DESC`
  );

  return NextResponse.json({
    payments: rows.map((r) => ({
      ...r,
      packages: { id: r.package_id, name: r.pkg_name },
      owners: { id: r.owner_id, business_name: r.business_name },
    })),
  });
}
