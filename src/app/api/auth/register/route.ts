import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { withTransaction } from "@/lib/db/mysql";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/jwt";
import { registerSchema } from "@/lib/validation/schemas";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { slugify } from "@/lib/utils";
import { syncMitraProspectStatus } from "@/lib/prospects";
import type { RowDataPacket } from "mysql2/promise";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(`register:${ip}`, 5, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak percobaan pendaftaran. Coba lagi dalam ${rl.retryAfterSec} detik.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid" },
        { status: 400 }
      );
    }

    const { fullName, password, role, businessName, whatsappNumber, city } = parsed.data;
    const email = parsed.data.email.trim().toLowerCase();
    const safeRole = role === "mitra" ? "mitra" : "public";
    const userId = crypto.randomUUID();
    const passwordHash = await bcrypt.hash(password, 10);

    await withTransaction(async (conn) => {
      const [existing] = await conn.query<RowDataPacket[]>(
        "SELECT id FROM users WHERE email = ? LIMIT 1",
        [email]
      );
      if (existing.length > 0) {
        throw new Error("Email sudah terdaftar.");
      }

      await conn.execute(
        "INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)",
        [userId, email, passwordHash]
      );

      await conn.execute(
        "INSERT INTO profiles (id, full_name, email, phone, city) VALUES (?, ?, ?, ?, ?)",
        [userId, fullName, email, whatsappNumber ?? "", city ?? ""]
      );

      await conn.execute(
        "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)",
        [crypto.randomUUID(), userId, safeRole]
      );

      if (safeRole === "mitra") {
        const ownerId = crypto.randomUUID();
        const bizName = businessName?.trim() || `Kos ${fullName}`;

        await conn.execute(
          "INSERT INTO owners (id, user_id, business_name, whatsapp_number, city, status) VALUES (?, ?, ?, ?, ?, 'active')",
          [ownerId, userId, bizName, whatsappNumber ?? "", city ?? ""]
        );

        const baseSlug = slugify(bizName) || `mitra-${userId.slice(0, 6)}`;
        const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

        await conn.execute(
          "INSERT INTO property_brands (id, owner_id, slug, brand_name, whatsapp_number, city, primary_color, is_published) VALUES (?, ?, ?, ?, ?, ?, '#18181B', 1)",
          [crypto.randomUUID(), ownerId, uniqueSlug, bizName, whatsappNumber ?? "", city ?? ""]
        );

        // Grant automatic 1-month (30-day) full-feature free trial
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

        // Notify super_admins
        const [admins] = await conn.query<RowDataPacket[]>(
          "SELECT user_id FROM user_roles WHERE role = 'super_admin'"
        );
        for (const admin of admins) {
          await conn.execute(
            "INSERT INTO notifications (id, user_id, title, body, type, link) VALUES (?, ?, ?, ?, 'mitra_registered', '/admin/mitra')",
            [
              crypto.randomUUID(),
              admin.user_id,
              "Pendaftaran Mitra Baru",
              `${bizName} (${email}) baru saja mendaftar sebagai Mitra Pemilik Kos.`,
            ]
          );
        }
      }
    });

    if (safeRole === "mitra") {
      await syncMitraProspectStatus({
        whatsappNumber,
        businessName: businessName?.trim() || `Kos ${fullName}`,
        nextStatus: "uji_coba",
      });
    }

    const token = await signSessionToken({ userId, email, role: safeRole });
    const res = NextResponse.json({ ok: true, role: safeRole }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      secure: process.env.NODE_ENV === "production",
    });

    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Terjadi kesalahan server";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
