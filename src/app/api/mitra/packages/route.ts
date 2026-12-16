import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { getMitraSubscriptionContext } from "@/lib/auth/mitra-data";
import { query } from "@/lib/db/mysql";
import type { Package, PackageFeature } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [packages, features, subCtx] = await Promise.all([
    query<Package>("SELECT * FROM packages WHERE is_active = 1 ORDER BY sort_order ASC"),
    query<PackageFeature>("SELECT * FROM package_features"),
    getMitraSubscriptionContext(ctx.owner.id),
  ]);

  return NextResponse.json({
    packages: packages.map((p) => ({
      ...p,
      is_active: Boolean(p.is_active),
      package_features: features
        .filter((f) => f.package_id === p.id)
        .map((f) => ({ ...f, is_enabled: Boolean(f.is_enabled) })),
    })),
    activeSubscription: subCtx.subscription,
  });
}
