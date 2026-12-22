import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE_NAME } from "@/lib/auth/jwt";
import {
  createAppHandoffToken,
  getGoogleAuthJwtSecret,
  resolveGoogleUserAndSession,
  sanitizeNextPath,
} from "@/lib/auth/google-oauth";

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
    const { payload } = await jwtVerify(stateParam, getGoogleAuthJwtSecret());
    nextPath = sanitizeNextPath(payload.next);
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

    const resolution = await resolveGoogleUserAndSession({
      email,
      fullName,
      mode,
      signupRole,
    });

    if (!resolution.ok) {
      return NextResponse.redirect(new URL("/login?error=account_not_registered", origin));
    }

    const { sessionToken, role } = resolution;

    if (fromApp) {
      const handoffToken = await createAppHandoffToken({
        sessionToken,
        nextPath,
        role,
      });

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
