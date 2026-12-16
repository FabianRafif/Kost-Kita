import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { withTransaction } from "@/lib/db/mysql";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/jwt";
import { registerSchema } from "@/lib/validation/schemas";
import { slugify } from "@/lib/utils";
import type { RowDataPacket } from "mysql2/promise";

export async function POST(req: Request) {
  try {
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
          "INSERT INTO property_brands (id, owner_id, slug, brand_name, whatsapp_number, city, primary_color, is_published) VALUES (?, ?, ?, ?, ?, ?, '#18181B', 0)",
          [crypto.randomUUID(), ownerId, uniqueSlug, bizName, whatsappNumber ?? "", city ?? ""]
        );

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
