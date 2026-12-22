import { SignJWT } from "jose";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { queryOne, withTransaction } from "@/lib/db/mysql";
import { signSessionToken } from "@/lib/auth/jwt";
import { slugify } from "@/lib/utils";
import type { AppRole } from "@/types/database";
import type { RowDataPacket } from "mysql2/promise";

export function getGoogleAuthJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ?? "kostkita-local-dev-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export function sanitizeNextPath(raw: unknown): string {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export type GoogleSessionResolution =
  | { ok: true; sessionToken: string; role: AppRole; userId: string; email: string }
  | { ok: false; error: "account_not_registered" };

export async function resolveGoogleUserAndSession({
  email,
  fullName,
  mode,
  signupRole,
}: {
  email: string;
  fullName: string;
  mode: "login" | "register";
  signupRole: "public" | "mitra";
}): Promise<GoogleSessionResolution> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = fullName.trim() || cleanEmail.split("@")[0];

  let user = await queryOne<{ id: string; email: string }>(
    "SELECT id, email FROM users WHERE email = ? LIMIT 1",
    [cleanEmail]
  );

  if (!user) {
    if (mode !== "register" && cleanEmail !== "rafifazmi466@gmail.com") {
      return { ok: false, error: "account_not_registered" };
    }

    const newUserId = crypto.randomUUID();
    const randomPassHash = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);

    await withTransaction(async (conn) => {
      await conn.execute(
        "INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)",
        [newUserId, cleanEmail, randomPassHash]
      );
      await conn.execute(
        "INSERT INTO profiles (id, full_name, email, phone, city) VALUES (?, ?, ?, '', '')",
        [newUserId, cleanName, cleanEmail]
      );
      await conn.execute(
        "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'public')",
        [crypto.randomUUID(), newUserId]
      );
    });
    user = { id: newUserId, email: cleanEmail };
  }

  const roleRow = await queryOne<{ role: AppRole }>(
    "SELECT role FROM user_roles WHERE user_id = ? LIMIT 1",
    [user.id]
  );
  let role: AppRole = roleRow?.role ?? "public";

  if (cleanEmail === "rafifazmi466@gmail.com" && role !== "super_admin") {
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
        const bizName = `Kos ${cleanName}`;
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

  return { ok: true, sessionToken, role, userId: user.id, email: user.email };
}

export async function createAppHandoffToken({
  sessionToken,
  nextPath,
  role,
}: {
  sessionToken: string;
  nextPath: string;
  role: AppRole;
}): Promise<string> {
  return new SignJWT({
    sessionToken,
    next: nextPath,
    role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("2m")
    .sign(getGoogleAuthJwtSecret());
}
