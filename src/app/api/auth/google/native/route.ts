import { NextResponse } from "next/server";
import {
  createAppHandoffToken,
  resolveGoogleUserAndSession,
  sanitizeNextPath,
} from "@/lib/auth/google-oauth";

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
  return NextResponse.json({
    enabled: Boolean(clientId),
    clientId,
  });
}

export async function POST(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    return NextResponse.json({ error: "google_not_configured" }, { status: 500 });
  }

  const body = await req.json().catch(() => null);
  const idToken = String(body?.idToken ?? "").trim();
  const mode = body?.mode === "register" ? "register" : "login";
  const signupRole = body?.role === "mitra" ? "mitra" : "public";
  const nextPath = sanitizeNextPath(body?.next);

  if (!idToken) {
    return NextResponse.json({ error: "missing_id_token" }, { status: 400 });
  }

  try {
    const infoRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    const info = (await infoRes.json()) as {
      aud?: string;
      azp?: string;
      email?: string;
      email_verified?: string | boolean;
      name?: string;
    };

    const audValid = info.aud === clientId || info.azp === clientId;
    const emailVerified = info.email_verified === true || String(info.email_verified) === "true";

    if (!infoRes.ok || !audValid || !emailVerified || !info.email) {
      return NextResponse.json({ error: "invalid_google_token" }, { status: 401 });
    }

    const resolution = await resolveGoogleUserAndSession({
      email: info.email,
      fullName: info.name ?? info.email.split("@")[0],
      mode,
      signupRole,
    });

    if (!resolution.ok) {
      return NextResponse.json(
        {
          error: resolution.error,
          redirectUrl: "/login?error=account_not_registered",
        },
        { status: 403 }
      );
    }

    const handoffToken = await createAppHandoffToken({
      sessionToken: resolution.sessionToken,
      nextPath,
      role: resolution.role,
    });

    return NextResponse.json({
      ok: true,
      handoffUrl: `/api/auth/google/handoff?token=${encodeURIComponent(handoffToken)}`,
    });
  } catch {
    return NextResponse.json({ error: "google_failed" }, { status: 500 });
  }
}
