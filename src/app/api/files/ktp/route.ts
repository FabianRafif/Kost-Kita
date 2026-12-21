import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import crypto from "crypto";
import path from "path";
import { getCurrentUserContext } from "@/lib/auth/session";
import { queryOne } from "@/lib/db/mysql";

export async function GET(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const relPath = searchParams.get("path") ?? "";
  const sanitized = relPath.replace(/\.\./g, "").replace(/^\/+/, "");
  if (!sanitized) {
    return NextResponse.json({ error: "Path tidak valid" }, { status: 400 });
  }

  // Access control: super_admin, the user who uploaded it, or the Mitra who owns the booking/tenant
  if (ctx.role !== "super_admin") {
    const isUploader =
      sanitized.startsWith(`ktp-bookings/${ctx.userId}/`) ||
      sanitized.startsWith(`cld:kostkita/ktp-private/ktp-bookings/${ctx.userId}/`);

    const isDirectMitraUpload =
      Boolean(ctx.owner) &&
      (sanitized.startsWith(`${ctx.owner!.id}/`) ||
        sanitized.startsWith(`cld:kostkita/ktp-private/${ctx.owner!.id}/`));

    let isBookingOrTenantOwner = false;
    if (!isUploader && !isDirectMitraUpload && ctx.owner) {
      const encoded = encodeURIComponent(sanitized);
      const expectedUrl = `/api/files/ktp?path=${encoded}`;
      const match = await queryOne<{ id: string }>(
        `SELECT id FROM room_bookings WHERE owner_id = ? AND ktp_image_url = ?
         UNION ALL
         SELECT id FROM active_tenants WHERE owner_id = ? AND ktp_image_url = ?
         LIMIT 1`,
        [ctx.owner.id, expectedUrl, ctx.owner.id, expectedUrl]
      );
      isBookingOrTenantOwner = Boolean(match);
    }

    if (!isUploader && !isDirectMitraUpload && !isBookingOrTenantOwner) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  if (sanitized.startsWith("cld:")) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
    if (!cloudName || !apiSecret) {
      return NextResponse.json({ error: "Konfigurasi storage belum lengkap" }, { status: 500 });
    }

    const assetPath = sanitized.slice(4);
    const sig = crypto
      .createHash("sha1")
      .update(`${assetPath}${apiSecret}`)
      .digest("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .slice(0, 8);
    const signedUrl = `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/authenticated/s--${sig}--/${assetPath}`;

    try {
      const upstream = await fetch(signedUrl);
      if (!upstream.ok) {
        return NextResponse.json({ error: "File KTP tidak ditemukan" }, { status: 404 });
      }
      const data = await upstream.arrayBuffer();
      const contentType = upstream.headers.get("content-type") || "image/jpeg";
      return new Response(data, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "private, no-store",
        },
      });
    } catch {
      return NextResponse.json({ error: "Gagal mengambil file KTP" }, { status: 502 });
    }
  }

  try {
    const fullPath = path.join(process.cwd(), "storage", "ktp-private", sanitized);
    const rootDir = path.join(process.cwd(), "storage", "ktp-private");
    if (!fullPath.startsWith(rootDir)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const data = await readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType =
      ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";

    return new Response(data, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "File KTP tidak ditemukan" }, { status: 404 });
  }
}
