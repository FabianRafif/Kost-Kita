import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, queryOne } from "@/lib/db/mysql";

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
