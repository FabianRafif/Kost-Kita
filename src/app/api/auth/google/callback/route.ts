import { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { queryOne, withTransaction } from "@/lib/db/mysql";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/jwt";
import { slugify } from "@/lib/utils";
import type { AppRole } from "@/types/database";
import type { RowDataPacket } from "mysql2/promise";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ?? "kostkita-local-dev-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

function sanitizeNext(raw: unknown): string {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");

  if (!code || !stateParam) {
    return NextResponse.redirect(new URL("/login?error=google_cancelled", origin));
  }

  let nextPath = "/";
  let fromApp = false;
  let signupRole: "public" | "mitra" = "public";
  let mode: "login" | "register" = "login";
  try {
    const { payload } = await jwtVerify(stateParam, getJwtSecret());
    nextPath = sanitizeNext(payload.next);
    fromApp = Boolean(payload.app);
    signupRole = payload.signupRole === "mitra" ? "mitra" : "public";
    mode = payload.mode === "register" ? "register" : "login";
  } catch {
    return NextResponse.redirect(new URL("/login?error=google_state_invalid", origin));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", origin));
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(new URL("/login?error=google_token_failed", origin));
    }

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const userInfo = (await userInfoRes.json()) as {
      email?: string;
      name?: string;
    };

    const email = userInfo.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.redirect(new URL("/login?error=google_no_email", origin));
    }
    const fullName = userInfo.name?.trim() || email.split("@")[0];

    let user = await queryOne<{ id: string; email: string }>(
      "SELECT id, email FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    if (!user) {
      if (mode !== "register" && email !== "rafifazmi466@gmail.com") {
        return NextResponse.redirect(new URL("/login?error=account_not_registered", origin));
      }

      const newUserId = crypto.randomUUID();
      const randomPassHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);

      await withTransaction(async (conn) => {
        await conn.execute(
          "INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)",
          [newUserId, email, randomPassHash]
        );
        await conn.execute(
          "INSERT INTO profiles (id, full_name, email, phone, city) VALUES (?, ?, ?, '', '')",
          [newUserId, fullName, email]
        );
        await conn.execute(
          "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'public')",
          [crypto.randomUUID(), newUserId]
        );
      });
      user = { id: newUserId, email };
    }

    const roleRow = await queryOne<{ role: AppRole }>(
      "SELECT role FROM user_roles WHERE user_id = ? LIMIT 1",
      [user.id]
    );
    let role: AppRole = roleRow?.role ?? "public";

    if (email === "rafifazmi466@gmail.com" && role !== "super_admin") {
      role = "super_admin";
      await withTransaction(async (conn) => {
        if (roleRow) {
          await conn.execute("UPDATE user_roles SET role = 'super_admin' WHERE user_id = ?", [
            user!.id,
          ]);
        } else {
          await conn.execute(
            "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'super_admin')",
            [crypto.randomUUID(), user!.id]
          );
        }
      });
    } else if (signupRole === "mitra" && role === "public") {
      role = "mitra";
      await withTransaction(async (conn) => {
        if (roleRow) {
          await conn.execute("UPDATE user_roles SET role = 'mitra' WHERE user_id = ?", [
            user!.id,
          ]);
        } else {
          await conn.execute(
            "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'mitra')",
            [crypto.randomUUID(), user!.id]
          );
        }

        const [existingOwners] = await conn.query<RowDataPacket[]>(
          "SELECT id FROM owners WHERE user_id = ? LIMIT 1",
          [user!.id]
        );
        if (existingOwners.length === 0) {
          const ownerId = crypto.randomUUID();
          const bizName = `Kos ${fullName}`;
          await conn.execute(
            "INSERT INTO owners (id, user_id, business_name, whatsapp_number, city, status) VALUES (?, ?, ?, '', '', 'active')",
            [ownerId, user!.id, bizName]
          );
          const baseSlug = slugify(bizName) || `mitra-${user!.id.slice(0, 6)}`;
          const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
          await conn.execute(
            "INSERT INTO property_brands (id, owner_id, slug, brand_name, whatsapp_number, city, primary_color, is_published) VALUES (?, ?, ?, ?, '', '', '#18181B', 1)",
            [crypto.randomUUID(), ownerId, uniqueSlug, bizName]
          );

          const [pkgRows] = await conn.query<RowDataPacket[]>(
            "SELECT id FROM packages WHERE is_active = 1 ORDER BY max_rooms DESC, monthly_price DESC LIMIT 1"
          );
          const trialPkgId = pkgRows[0]?.id as string | undefined;
          if (trialPkgId) {
            const subId = crypto.randomUUID();
            const startDate = new Date();
            const endDate = new Date(startDate.getTime() + 30 * 24 * 60 * 60 * 1000);
            await conn.execute(
              `INSERT INTO subscriptions (id, owner_id, package_id, billing_cycle, start_date, end_date, subscription_status, payment_status)
               VALUES (?, ?, ?, 'monthly', ?, ?, 'active', 'trial')`,
              [subId, ownerId, trialPkgId, startDate, endDate]
            );
            await conn.execute(
              `INSERT INTO subscription_history (id, subscription_id, owner_id, previous_package_id, new_package_id, action, notes)
               VALUES (?, ?, ?, NULL, ?, 'trial_activated', 'Gratis 1 bulan uji coba semua fitur')`,
              [crypto.randomUUID(), subId, ownerId, trialPkgId]
            );
          }
        }
      });
    }

    const sessionToken = await signSessionToken({
      userId: user.id,
      email: user.email,
      role,
    });

    if (fromApp) {
      const handoffToken = await new SignJWT({
        sessionToken,
        next: nextPath,
        role,
      })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt()
        .setExpirationTime("2m")
        .sign(getJwtSecret());

      const deepLink = `kostkita://auth?token=${encodeURIComponent(handoffToken)}&next=${encodeURIComponent(nextPath)}`;
      const intentLink = `intent://auth?token=${encodeURIComponent(handoffToken)}&next=${encodeURIComponent(nextPath)}#Intent;scheme=kostkita;package=id.kostkita.app;end`;
      const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Kembali ke KostKita</title>
  <style>
    body{font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#f8fafc;margin:0;padding:24px;text-align:center}
    .card{background:#fff;border-radius:24px;padding:28px 24px;max-width:340px;width:100%;box-shadow:0 12px 30px rgba(15,23,42,.08)}
    a{display:inline-block;margin-top:16px;background:#0F5BFF;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600;font-size:14px}
  </style>
</head>
<body>
  <div class="card">
    <h2 style="margin:0 0 8px;font-size:18px;color:#0f172a">Login Google Berhasil</h2>
    <p style="margin:0;font-size:13px;color:#64748b">Mengalihkan kembali ke aplikasi KostKita...</p>
    <a href="${intentLink}">Buka Aplikasi KostKita</a>
  </div>
  <script>
    window.location.href = ${JSON.stringify(deepLink)};
    setTimeout(function() {
      window.location.replace(${JSON.stringify(intentLink)});
    }, 350);
  </script>
</body>
</html>`;
      return new NextResponse(html, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    const isAdmin = role === "super_admin" || role === "mitra_admin";
    const defaultDest = isAdmin ? "/admin" : role === "mitra" ? "/mitra" : "/";
    const finalDest =
      isAdmin && nextPath.startsWith("/mitra")
        ? "/admin"
        : nextPath !== "/"
          ? nextPath
          : defaultDest;

    const res = NextResponse.redirect(new URL(finalDest, origin));
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch {
    return NextResponse.redirect(new URL("/login?error=google_failed", origin));
  }
}
