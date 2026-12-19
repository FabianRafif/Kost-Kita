import { NextResponse } from "next/server";
import { SignJWT } from "jose";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ?? "kostkita-local-dev-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

function sanitizeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export async function GET(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", req.url));
  }

  const { searchParams, origin } = new URL(req.url);
  const nextPath = sanitizeNext(searchParams.get("next"));
  const fromApp = searchParams.get("app") === "1";
  const mode = searchParams.get("mode") === "register" ? "register" : "login";
  const signupRole =
    searchParams.get("role") === "mitra" || nextPath.startsWith("/mitra")
      ? "mitra"
      : "public";

  const state = await new SignJWT({ next: nextPath, app: fromApp, signupRole, mode })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(getJwtSecret());

  const redirectUri = `${origin}/api/auth/google/callback`;
  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("prompt", "select_account");
  authUrl.searchParams.set("state", state);

  return NextResponse.redirect(authUrl.toString());
}
