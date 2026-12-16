import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { query, withTransaction } from "@/lib/db/mysql";
import { packageUpdateSchema } from "@/lib/validation/schemas";
import type { Package, PackageFeature } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [packages, features] = await Promise.all([
    query<Package>("SELECT * FROM packages ORDER BY sort_order ASC"),
    query<PackageFeature>("SELECT * FROM package_features"),
  ]);

  return NextResponse.json({
    packages: packages.map((p) => ({
      ...p,
      is_active: Boolean(p.is_active),
      package_features: features
        .filter((f) => f.package_id === p.id)
        .map((f) => ({ ...f, is_enabled: Boolean(f.is_enabled) })),
    })),
  });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = packageUpdateSchema.safeParse(body);
  if (!parsed.success || !body.id) {
    return NextResponse.json({ error: "Data paket tidak valid" }, { status: 400 });
  }

  const d = parsed.data;
  await withTransaction(async (conn) => {
    await conn.execute(
      `UPDATE packages
       SET name = ?, max_rooms = ?, max_properties = ?, storage_limit_mb = ?,
           monthly_price = ?, yearly_price = ?, is_active = ?
       WHERE id = ?`,
      [
        d.name,
        d.max_rooms,
        d.max_properties,
        d.storage_limit_mb,
        d.monthly_price,
        d.yearly_price,
        d.is_active ? 1 : 0,
        body.id,
      ]
    );

    if (Array.isArray(body.features)) {
      for (const f of body.features) {
        await conn.execute(
          "UPDATE package_features SET is_enabled = ? WHERE id = ? AND package_id = ?",
          [f.is_enabled ? 1 : 0, f.id, body.id]
        );
      }
    }
  });

  return NextResponse.json({ ok: true });
}
