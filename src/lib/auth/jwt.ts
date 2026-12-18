import { SignJWT, jwtVerify } from "jose";
import type { AppRole } from "@/types/database";

export const SESSION_COOKIE_NAME = "kostkita_session";

export interface SessionPayload {
  userId: string;
  email: string;
  role: AppRole;
}

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ?? "kostkita-local-dev-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub) return null;
    return {
      userId: payload.sub,
      email: String(payload.email ?? ""),
      role: (payload.role as AppRole) ?? "public",
    };
  } catch {
    return null;
  }
}
