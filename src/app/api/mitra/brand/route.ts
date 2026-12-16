import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, queryOne } from "@/lib/db/mysql";
import { brandUpdateSchema } from "@/lib/validation/schemas";
import type { PropertyBrand } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const brand = await queryOne<PropertyBrand>(
    "SELECT * FROM property_brands WHERE owner_id = ? LIMIT 1",
    [ctx.owner.id]
  );

  return NextResponse.json({ ownerId: ctx.owner.id, brand });
}

export async function PUT(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    if (!ctx?.owner) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json();
    const parsed = brandUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data brand tidak valid" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const existing = await queryOne<{ id: string }>(
      "SELECT id FROM property_brands WHERE owner_id = ? LIMIT 1",
      [ctx.owner.id]
    );

    if (existing) {
      await execute(
        `UPDATE property_brands
         SET brand_name = ?, slug = ?, tagline = ?, description = ?, primary_color = ?,
             whatsapp_number = ?, instagram_url = ?, address = ?, city = ?, logo_url = ?, cover_url = ?
         WHERE owner_id = ?`,
        [
          d.brand_name,
          d.slug,
          d.tagline ?? "",
          d.description ?? "",
          d.primary_color,
          d.whatsapp_number,
          d.instagram_url ?? "",
          d.address ?? "",
          d.city ?? "",
          d.logo_url ?? "",
          d.cover_url ?? "",
          ctx.owner.id,
        ]
      );
    } else {
      await execute(
        `INSERT INTO property_brands (
          id, owner_id, brand_name, slug, tagline, description, primary_color,
          whatsapp_number, instagram_url, address, city, logo_url, cover_url, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          crypto.randomUUID(),
          ctx.owner.id,
          d.brand_name,
          d.slug,
          d.tagline ?? "",
          d.description ?? "",
          d.primary_color,
          d.whatsapp_number,
          d.instagram_url ?? "",
          d.address ?? "",
          d.city ?? "",
          d.logo_url ?? "",
          d.cover_url ?? "",
        ]
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyimpan brand";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
