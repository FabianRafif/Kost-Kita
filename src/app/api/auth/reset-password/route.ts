import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { execute, queryOne } from "@/lib/db/mysql";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ?? "kostkita-local-dev-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`reset:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak percobaan. Coba lagi dalam ${rl.retryAfterSec} detik.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
    const body = (await req.json()) as { token?: string; password?: string };
    const token = String(body.token ?? "").trim();
    const password = String(body.password ?? "");

    if (!token) {
      return NextResponse.json({ error: "Token reset tidak ditemukan." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "Password baru minimal 8 karakter." }, { status: 400 });
    }

    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.purpose !== "password_reset" || !payload.sub) {
      return NextResponse.json({ error: "Token reset tidak valid." }, { status: 400 });
    }

    const user = await queryOne<{ id: string; password_hash: string }>(
      "SELECT id, password_hash FROM users WHERE id = ? LIMIT 1",
      [payload.sub]
    );

    if (!user || user.password_hash.slice(0, 12) !== String(payload.pwdPrefix ?? "")) {
      return NextResponse.json(
        { error: "Tautan reset sudah kedaluwarsa atau sudah digunakan." },
        { status: 400 }
      );
    }

    const newHash = await bcrypt.hash(password, 10);
    await execute("UPDATE users SET password_hash = ? WHERE id = ?", [newHash, user.id]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Tautan reset tidak valid atau sudah kedaluwarsa." },
      { status: 400 }
    );
  }
}
