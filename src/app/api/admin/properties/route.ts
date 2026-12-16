import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query } from "@/lib/db/mysql";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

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
    view_count: number;
    created_at: string;
    business_name: string;
    owner_email: string;
  }>(
    `SELECT p.id, p.title, p.slug, p.kost_type, p.city, p.district, p.min_price,
            p.total_rooms, p.available_rooms, p.is_published, p.view_count, p.created_at,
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
    })),
  });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, is_published } = await req.json();
  if (!id) {
    return NextResponse.json({ error: "ID properti wajib diisi" }, { status: 400 });
  }

  await execute("UPDATE properties SET is_published = ? WHERE id = ?", [
    is_published ? 1 : 0,
    id,
  ]);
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
