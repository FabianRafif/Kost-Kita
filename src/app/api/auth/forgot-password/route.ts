import { NextResponse } from "next/server";
import { SignJWT } from "jose";
import nodemailer from "nodemailer";
import { queryOne } from "@/lib/db/mysql";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ?? "kostkita-local-dev-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string };
    const email = String(body.email ?? "").trim().toLowerCase();

    if (!email || !email.includes("@")) {
      return NextResponse.json({ error: "Masukkan alamat email yang valid." }, { status: 400 });
    }

    const ip = getClientIp(req);
    const rl = await checkRateLimit(`forgot:${ip}:${email}`, 3, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak permintaan reset. Coba lagi dalam ${rl.retryAfterSec} detik.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim();
    if (!smtpUser || !smtpPass) {
      return NextResponse.json(
        { error: "Server email (SMTP_USER / SMTP_PASS) belum dikonfigurasi." },
        { status: 503 }
      );
    }

    const user = await queryOne<{ id: string; email: string; password_hash: string }>(
      "SELECT id, email, password_hash FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    // Return success even if email isn't registered to avoid email enumeration
    if (!user) {
      return NextResponse.json({ ok: true });
    }

    const resetToken = await new SignJWT({
      purpose: "password_reset",
      email: user.email,
      pwdPrefix: user.password_hash.slice(0, 12),
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id)
      .setIssuedAt()
      .setExpirationTime("30m")
      .sign(getJwtSecret());

    const { origin } = new URL(req.url);
    const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(resetToken)}`;

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST?.trim() || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 465),
      secure: Number(process.env.SMTP_PORT || 465) === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: `"KostKita" <${smtpUser}>`,
      to: user.email,
      subject: "Reset Password Akun KostKita",
      html: `
        <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;background:#f8fafc;border-radius:16px">
          <div style="background:#ffffff;padding:28px;border-radius:16px;border:1px solid #e2e8f0">
            <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px">Reset Password KostKita</h2>
            <p style="margin:0 0 18px;color:#475569;font-size:14px;line-height:1.5">
              Kami menerima permintaan untuk mengatur ulang password akun <strong>${user.email}</strong>.
              Klik tombol di bawah ini untuk membuat password baru (berlaku 30 menit):
            </p>
            <a href="${resetUrl}" style="display:inline-block;background:#0F5BFF;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:600;font-size:14px">
              Atur Ulang Password
            </a>
            <p style="margin:20px 0 0;color:#94a3b8;font-size:12px;line-height:1.5">
              Jika kamu tidak merasa meminta reset password, abaikan saja email ini.
            </p>
          </div>
        </div>
      `,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengirim email reset password.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
