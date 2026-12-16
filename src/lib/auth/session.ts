import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { queryOne } from "@/lib/db/mysql";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./jwt";
import type { AppRole, Owner, Profile } from "@/types/database";

export interface UserContext {
  userId: string;
  email: string;
  role: AppRole;
  profile: Profile | null;
  owner: Owner | null;
}

export async function getCurrentUserContext(): Promise<UserContext | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  if (!session) return null;

  try {
    const [profile, roleRow, owner] = await Promise.all([
      queryOne<Profile>("SELECT * FROM profiles WHERE id = ? LIMIT 1", [session.userId]),
      queryOne<{ role: AppRole }>("SELECT role FROM user_roles WHERE user_id = ? LIMIT 1", [
        session.userId,
      ]),
      queryOne<Owner>("SELECT * FROM owners WHERE user_id = ? LIMIT 1", [session.userId]),
    ]);

    return {
      userId: session.userId,
      email: session.email,
      role: roleRow?.role ?? session.role,
      profile,
      owner,
    };
  } catch {
    return null;
  }
}

export async function requireAuth(redirectTo = "/login"): Promise<UserContext> {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    redirect(redirectTo);
  }
  return ctx;
}

export async function requireRole(allowed: AppRole[]): Promise<UserContext> {
  const ctx = await requireAuth();
  if (!allowed.includes(ctx.role)) {
    redirect("/");
  }
  return ctx;
}

export async function requireMitraOwner(): Promise<UserContext & { owner: Owner }> {
  const ctx = await requireRole(["mitra", "super_admin"]);
  if (!ctx.owner) {
    redirect("/mitra/pengaturan");
  }
  return ctx as UserContext & { owner: Owner };
}
