import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query, queryOne } from "@/lib/db/mysql";
import type { Property, PropertyImage } from "@/types/database";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx) return NextResponse.json({ properties: [] }, { status: 401 });

  const rows = await query<Property>(
    `SELECT p.*
     FROM favorites f
     JOIN properties p ON p.id = f.property_id
     WHERE f.user_id = ? AND p.deleted_at IS NULL AND p.is_published = 1
     ORDER BY f.created_at DESC`,
    [ctx.userId]
  );

  let properties: Property[] = [];
  if (rows.length > 0) {
    const ids = rows.map((r) => r.id);
    const imgs = await query<PropertyImage>(
      `SELECT * FROM property_images WHERE property_id IN (${ids.map(() => "?").join(",")}) ORDER BY sort_order ASC`,
      ids
    );
    properties = rows.map((p) => ({
      ...p,
      property_images: imgs.filter((i) => i.property_id === p.id),
    }));
  }

  return NextResponse.json(
    { properties },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { property_id } = await req.json();
  if (!property_id) {
    return NextResponse.json({ error: "property_id wajib diisi" }, { status: 400 });
  }

  const existing = await queryOne<{ id: string }>(
    "SELECT id FROM favorites WHERE user_id = ? AND property_id = ? LIMIT 1",
    [ctx.userId, property_id]
  );

  if (existing) {
    await execute("DELETE FROM favorites WHERE id = ?", [existing.id]);
    revalidatePath("/favorit");
    revalidatePath("/");
    return NextResponse.json({ favorited: false });
  } else {
    await execute(
      "INSERT INTO favorites (id, user_id, property_id) VALUES (?, ?, ?)",
      [crypto.randomUUID(), ctx.userId, property_id]
    );
    revalidatePath("/favorit");
    revalidatePath("/");
    return NextResponse.json({ favorited: true });
  }
}
