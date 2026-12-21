import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUserContext, isAdminRole } from "@/lib/auth/session";
import { ensurePropertyFeatureColumns, execute, query } from "@/lib/db/mysql";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensurePropertyFeatureColumns();

  const properties = await query<{
    id: string;
    title: string;
    slug: string;
    kost_type: string;
    city: string;
    district: string;
    min_price: number;
    total_rooms: number;
    available_rooms: number;
    is_published: number;
    is_verified: number;
    is_demo: number;
    view_count: number;
    created_at: string;
    business_name: string;
    owner_email: string;
  }>(
    `SELECT p.id, p.title, p.slug, p.kost_type, p.city, p.district, p.min_price,
            p.total_rooms, p.available_rooms, p.is_published, p.is_verified, p.is_demo, p.view_count, p.created_at,
            o.business_name, pr.email AS owner_email
     FROM properties p
     JOIN owners o ON o.id = p.owner_id
     JOIN profiles pr ON pr.id = o.user_id
     WHERE p.deleted_at IS NULL
     ORDER BY p.created_at DESC`
  );

  return NextResponse.json({
    properties: properties.map((p) => ({
      ...p,
      is_published: Boolean(p.is_published),
      is_verified: Boolean(p.is_verified),
      is_demo: Boolean(p.is_demo || p.owner_email?.endsWith("@kostkita.demo") || p.slug?.endsWith("-demo")),
    })),
  });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !isAdminRole(ctx.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await ensurePropertyFeatureColumns();
  const body = await req.json();

  if (body.action === "bulk_demo_publish" && typeof body.is_published === "boolean") {
    await execute("UPDATE properties SET is_published = ? WHERE is_demo = 1 AND deleted_at IS NULL", [
      body.is_published ? 1 : 0,
    ]);
    revalidatePath("/");
    return NextResponse.json({ ok: true });
  }

  const { id, is_published, is_verified, is_demo } = body as {
    id?: string;
    is_published?: boolean;
    is_verified?: boolean;
    is_demo?: boolean;
  };
  if (!id) {
    return NextResponse.json({ error: "ID properti wajib diisi" }, { status: 400 });
  }

  if (typeof is_published === "boolean") {
    await execute("UPDATE properties SET is_published = ? WHERE id = ?", [
      is_published ? 1 : 0,
      id,
    ]);
  }
  if (typeof is_verified === "boolean") {
    await execute("UPDATE properties SET is_verified = ? WHERE id = ?", [
      is_verified ? 1 : 0,
      id,
    ]);
  }
  if (typeof is_demo === "boolean") {
    await execute("UPDATE properties SET is_demo = ? WHERE id = ?", [
      is_demo ? 1 : 0,
      id,
    ]);
  }

  revalidatePath("/");
  revalidatePath("/kos/[slug]", "page");
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") ?? "";
  if (!id) {
    return NextResponse.json({ error: "ID properti wajib diisi" }, { status: 400 });
  }

  await execute("UPDATE properties SET deleted_at = NOW(), is_published = 0 WHERE id = ?", [id]);
  return NextResponse.json({ ok: true });
}
