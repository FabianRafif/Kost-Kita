import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query, queryOne } from "@/lib/db/mysql";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const users = await query<{
    id: string;
    email: string;
    full_name: string;
    phone: string;
    city: string;
    role: "public" | "mitra" | "super_admin";
    created_at: string;
  }>(
    `SELECT u.id, u.email, p.full_name, p.phone, p.city,
            COALESCE(ur.role, 'public') AS role, u.created_at
     FROM users u
     LEFT JOIN profiles p ON p.id = u.id
     LEFT JOIN user_roles ur ON ur.user_id = u.id
     ORDER BY u.created_at DESC`
  );

  return NextResponse.json({ users, currentUserId: ctx.userId });
}

export async function PATCH(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, role } = await req.json();
  if (!id || !["public", "mitra", "super_admin"].includes(role)) {
    return NextResponse.json({ error: "Data tidak valid" }, { status: 400 });
  }
  if (id === ctx.userId && role !== "super_admin") {
    return NextResponse.json(
      { error: "Tidak dapat menurunkan role akun sendiri." },
      { status: 400 }
    );
  }

  const existingRole = await queryOne<{ id: string }>(
    "SELECT id FROM user_roles WHERE user_id = ? LIMIT 1",
    [id]
  );
  if (existingRole) {
    await execute("UPDATE user_roles SET role = ? WHERE user_id = ?", [role, id]);
  } else {
    await execute("INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)", [
      crypto.randomUUID(),
      id,
      role,
    ]);
  }

  if (role === "mitra") {
    const existingOwner = await queryOne<{ id: string }>(
      "SELECT id FROM owners WHERE user_id = ? LIMIT 1",
      [id]
    );
    if (!existingOwner) {
      const profile = await queryOne<{ full_name: string; phone: string; city: string }>(
        "SELECT full_name, phone, city FROM profiles WHERE id = ? LIMIT 1",
        [id]
      );
      await execute(
        "INSERT INTO owners (id, user_id, business_name, whatsapp_number, city, status) VALUES (?, ?, ?, ?, ?, 'active')",
        [
          crypto.randomUUID(),
          id,
          profile?.full_name ? `Kos ${profile.full_name}` : "Kos Mitra Baru",
          profile?.phone ?? "",
          profile?.city ?? "",
        ]
      );
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") ?? "";
  if (!id || id === ctx.userId) {
    return NextResponse.json(
      { error: "Tidak dapat menghapus akun sendiri atau ID tidak valid." },
      { status: 400 }
    );
  }

  await execute("DELETE FROM users WHERE id = ?", [id]);
  return NextResponse.json({ ok: true });
}
