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

  const fetchUserRecords = async () => {
    const row = await queryOne<{
      p_id: string | null;
      p_full_name: string | null;
      p_email: string | null;
      p_phone: string | null;
      p_avatar_url: string | null;
      p_city: string | null;
      p_created_at: string | null;
      p_updated_at: string | null;
      ur_role: AppRole | null;
      o_id: string | null;
      o_user_id: string | null;
      o_business_name: string | null;
      o_whatsapp_number: string | null;
      o_address: string | null;
      o_city: string | null;
      o_bank_name: string | null;
      o_bank_account_number: string | null;
      o_bank_account_holder: string | null;
      o_status: Owner["status"] | null;
      o_suspended_reason: string | null;
      o_created_at: string | null;
    }>(
      `SELECT p.id AS p_id, p.full_name AS p_full_name, p.email AS p_email, p.phone AS p_phone,
              p.avatar_url AS p_avatar_url, p.city AS p_city, p.created_at AS p_created_at, p.updated_at AS p_updated_at,
              ur.role AS ur_role,
              o.id AS o_id, o.user_id AS o_user_id, o.business_name AS o_business_name,
              o.whatsapp_number AS o_whatsapp_number, o.address AS o_address, o.city AS o_city,
              o.bank_name AS o_bank_name, o.bank_account_number AS o_bank_account_number,
              o.bank_account_holder AS o_bank_account_holder, o.status AS o_status,
              o.suspended_reason AS o_suspended_reason, o.created_at AS o_created_at
       FROM users u
       LEFT JOIN profiles p ON p.id = u.id
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN owners o ON o.user_id = u.id
       WHERE u.id = ?
       LIMIT 1`,
      [session.userId]
    );

    const profile: Profile | null = row?.p_id
      ? {
          id: row.p_id,
          full_name: row.p_full_name ?? "",
          email: row.p_email ?? session.email,
          phone: row.p_phone,
          avatar_url: row.p_avatar_url,
          city: row.p_city,
          created_at: row.p_created_at ?? "",
          updated_at: row.p_updated_at ?? "",
        }
      : null;

    const owner: Owner | null = row?.o_id
      ? {
          id: row.o_id,
          user_id: row.o_user_id ?? session.userId,
          business_name: row.o_business_name ?? "",
          whatsapp_number: row.o_whatsapp_number ?? "",
          address: row.o_address ?? "",
          city: row.o_city ?? "",
          bank_name: row.o_bank_name ?? undefined,
          bank_account_number: row.o_bank_account_number ?? undefined,
          bank_account_holder: row.o_bank_account_holder ?? undefined,
          status: row.o_status ?? "active",
          suspended_reason: row.o_suspended_reason ?? null,
          created_at: row.o_created_at ?? "",
        }
      : null;

    return {
      userId: session.userId,
      email: session.email,
      role: row?.ur_role ?? session.role,
      profile,
      owner,
    };
  };

  try {
    return await fetchUserRecords();
  } catch {
    try {
      await new Promise((r) => setTimeout(r, 200));
      return await fetchUserRecords();
    } catch {
      // Jangan langsung logout jika hanya gangguan koneksi DB sementara — pakai data JWT yang sudah terverifikasi
      return {
        userId: session.userId,
        email: session.email,
        role: session.role,
        profile: null,
        owner: null,
      };
    }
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

export function isAdminRole(role: AppRole): boolean {
  return role === "super_admin" || role === "mitra_admin";
}

export async function requireMitraOwner(): Promise<UserContext & { owner: Owner }> {
  const ctx = await requireRole(["mitra", "super_admin"]);
  if (!ctx.owner) {
    if (ctx.role === "super_admin") {
      redirect("/admin");
    }
    redirect("/");
  }
  return ctx as UserContext & { owner: Owner };
}
