import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getCurrentUserContext } from "@/lib/auth/session";

const ALLOWED_BUCKETS = ["kost-media", "brand-assets", "payment-proofs", "platform-assets"] as const;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const bucket = String(formData.get("bucket") ?? "kost-media");
    const folderPrefix = String(formData.get("folderPrefix") ?? "general").replace(/[^a-zA-Z0-9/_-]/g, "");

    if (!file) {
      return NextResponse.json({ error: "File tidak ditemukan" }, { status: 400 });
    }

    if (!ALLOWED_BUCKETS.includes(bucket as (typeof ALLOWED_BUCKETS)[number])) {
      return NextResponse.json({ error: "Bucket penyimpanan tidak valid" }, { status: 400 });
    }

    if (bucket === "platform-assets" && ctx.role !== "super_admin") {
      return NextResponse.json({ error: "Hanya Super Admin yang dapat mengunggah aset platform" }, { status: 403 });
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json({ error: "Tipe file harus JPG, PNG, atau WebP" }, { status: 400 });
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json({ error: "Ukuran file maksimal 5MB" }, { status: 400 });
    }

    const ext = file.type === "image/webp" ? "webp" : file.type === "image/png" ? "png" : "jpg";
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const relativePath = path.posix.join(bucket, folderPrefix, fileName);

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (bucket === "payment-proofs") {
      // Store payment proofs in private storage folder (served only via auth-checked route)
      const targetDir = path.join(process.cwd(), "storage", "payment-proofs", folderPrefix);
      await mkdir(targetDir, { recursive: true });
      await writeFile(path.join(targetDir, fileName), buffer);

      const proofStoragePath = path.posix.join(folderPrefix, fileName);
      return NextResponse.json({
        storage_path: proofStoragePath,
        image_url: `/api/files/payment-proof?path=${encodeURIComponent(proofStoragePath)}`,
        file_size_bytes: file.size,
      });
    }

    const publicDir = path.join(process.cwd(), "public", "uploads", bucket, folderPrefix);
    await mkdir(publicDir, { recursive: true });
    await writeFile(path.join(publicDir, fileName), buffer);

    return NextResponse.json({
      storage_path: relativePath,
      image_url: `/uploads/${relativePath}`,
      file_size_bytes: file.size,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal mengunggah file";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
