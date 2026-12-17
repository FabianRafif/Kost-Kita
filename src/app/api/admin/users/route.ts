import { NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, query, queryOne } from "@/lib/db/mysql";
import { logAuditEvent } from "@/lib/audit";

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

export async function PATCH() {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.role !== "super_admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(
    { error: "Role akun bawaan saat pendaftaran bersifat permanen dan tidak dapat diubah." },
    { status: 403 }
  );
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
  await logAuditEvent({
    actorId: ctx.userId,
    action: "DELETE_USER",
    entityType: "user",
    entityId: id,
    metadata: {},
  });

  return NextResponse.json({ ok: true });
}
