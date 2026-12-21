import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getCurrentUserContext } from "@/lib/auth/session";
import { execute, queryOne } from "@/lib/db/mysql";

export async function POST(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");

    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "Password baru minimal 8 karakter." },
        { status: 400 }
      );
    }

    const user = await queryOne<{ id: string; password_hash: string }>(
      "SELECT id, password_hash FROM users WHERE id = ? LIMIT 1",
      [ctx.userId]
    );
    if (!user) {
      return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    }

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "Password saat ini salah." },
        { status: 400 }
      );
    }

    const nextHash = await bcrypt.hash(newPassword, 10);
    await execute("UPDATE users SET password_hash = ? WHERE id = ?", [nextHash, ctx.userId]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengganti password";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
