import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import crypto from "crypto";
import path from "path";
import { getCurrentUserContext } from "@/lib/auth/session";

export async function GET(req: Request) {
  const ctx = await getCurrentUserContext();
  if (!ctx) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const relPath = searchParams.get("path") ?? "";
  const sanitized = relPath.replace(/\.\./g, "").replace(/^\/+/, "");

  // Only super_admin or owning mitra can view private payment proofs
  if (ctx.role !== "super_admin") {
    const ownsLocal = ctx.owner && sanitized.startsWith(`${ctx.owner.id}/`);
    const ownsCloud =
      ctx.owner && sanitized.startsWith(`cld:kostkita/payment-proofs/${ctx.owner.id}/`);
    if (!ownsLocal && !ownsCloud) {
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
        return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
      }
      const data = await upstream.arrayBuffer();
      const contentType = upstream.headers.get("content-type") || "image/jpeg";
      return new Response(data, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "private, max-age=300",
        },
      });
    } catch {
      return NextResponse.json({ error: "Gagal mengambil bukti pembayaran" }, { status: 502 });
    }
  }

  try {
    const fullPath = path.join(process.cwd(), "storage", "payment-proofs", sanitized);
    const data = await readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    const contentType =
      ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";

    return new Response(data, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "File tidak ditemukan" }, { status: 404 });
  }
}
