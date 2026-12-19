import { NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE_NAME } from "@/lib/auth/jwt";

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
  const token = searchParams.get("token");

  if (!token) {
    return NextResponse.redirect(new URL("/login?error=google_handoff_missing", origin));
  }

  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    const sessionToken = String(payload.sessionToken ?? "");
    const role = String(payload.role ?? "public");
    const nextPath = sanitizeNext(payload.next);

    if (!sessionToken) {
      return NextResponse.redirect(new URL("/login?error=google_handoff_invalid", origin));
    }

    const defaultDest =
      role === "super_admin" ? "/admin" : role === "mitra" ? "/mitra" : "/";
    const finalDest =
      role === "super_admin" && nextPath.startsWith("/mitra")
        ? "/admin"
        : nextPath !== "/"
          ? nextPath
          : defaultDest;

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Masuk ke KostKita</title>
</head>
<body style="font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#fff;margin:0;color:#64748b;font-size:13px">
  Memuat dashboard...
  <script>window.location.replace(${JSON.stringify(finalDest)});</script>
</body>
</html>`;

    const res = new NextResponse(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch {
    return NextResponse.redirect(new URL("/login?error=google_handoff_expired", origin));
  }
}
