import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import crypto from "crypto";
import path from "path";
import { getCurrentUserContext } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const ALLOWED_BUCKETS = ["kost-media", "brand-assets", "payment-proofs", "platform-assets", "ktp-private"] as const;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 4 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentUserContext();
    if (!ctx) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = getClientIp(req);
    const rl = await checkRateLimit(`upload:${ctx.userId}:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Terlalu banyak unggahan. Coba lagi dalam ${rl.retryAfterSec} detik.` },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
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

    const isVideo = ALLOWED_VIDEO_TYPES.includes(file.type);
    const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);

    if (!isImage && !(isVideo && bucket === "kost-media")) {
      return NextResponse.json({ error: "Tipe file harus JPG, PNG, WebP, atau Video MP4/WebM" }, { status: 400 });
    }

    if (isImage && file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "Ukuran gambar maksimal 5MB" }, { status: 400 });
    }

    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { error: "Ukuran video upload maksimal 4MB. Untuk video lebih besar, gunakan link URL video." },
        { status: 400 }
      );
    }

    const ext =
      file.type === "image/webp"
        ? "webp"
        : file.type === "image/png"
          ? "png"
          : file.type === "video/mp4"
            ? "mp4"
            : file.type === "video/webm"
              ? "webm"
              : file.type === "video/quicktime"
                ? "mov"
                : "jpg";
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const relativePath = path.posix.join(bucket, folderPrefix, fileName);

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

    if (cloudName && apiKey && apiSecret) {
      const isPrivateAsset = bucket === "payment-proofs" || bucket === "ktp-private";
      const folder = folderPrefix
        ? `kostkita/${bucket}/${folderPrefix}`
        : `kostkita/${bucket}`;
      const timestamp = Math.floor(Date.now() / 1000);
      const signaturePayload = isPrivateAsset
        ? `folder=${folder}&timestamp=${timestamp}&type=authenticated${apiSecret}`
        : `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
      const signature = crypto
        .createHash("sha1")
        .update(signaturePayload)
        .digest("hex");

      const cloudForm = new FormData();
      cloudForm.append("file", new Blob([bytes], { type: file.type }), fileName);
      cloudForm.append("api_key", apiKey);
      cloudForm.append("timestamp", String(timestamp));
      cloudForm.append("folder", folder);
      if (isPrivateAsset) {
        cloudForm.append("type", "authenticated");
      }
      cloudForm.append("signature", signature);

      const resourceType = isVideo ? "video" : "image";
      const cloudRes = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
        {
          method: "POST",
          body: cloudForm,
        }
      );
      const cloudJson = (await cloudRes.json()) as {
        secure_url?: string;
        public_id?: string;
        format?: string;
        bytes?: number;
        error?: { message?: string };
      };

      if (!cloudRes.ok || !cloudJson.secure_url || !cloudJson.public_id) {
        return NextResponse.json(
          { error: cloudJson.error?.message ?? "Gagal mengunggah ke Cloudinary" },
          { status: 502 }
        );
      }

      if (isPrivateAsset) {
        const assetFormat = cloudJson.format || ext;
        const assetStoragePath = `cld:${cloudJson.public_id}.${assetFormat}`;
        const proxyEndpoint = bucket === "ktp-private" ? "/api/files/ktp" : "/api/files/payment-proof";
        return NextResponse.json({
          storage_path: assetStoragePath,
          image_url: `${proxyEndpoint}?path=${encodeURIComponent(assetStoragePath)}`,
          file_size_bytes: cloudJson.bytes ?? file.size,
        });
      }

      return NextResponse.json({
        storage_path: cloudJson.public_id ?? relativePath,
        image_url: cloudJson.secure_url,
        file_size_bytes: cloudJson.bytes ?? file.size,
      });
    }

    if (bucket === "payment-proofs" || bucket === "ktp-private") {
      // Fallback: local private storage when Cloudinary is not configured
      const targetDir = path.join(process.cwd(), "storage", bucket, folderPrefix);
      await mkdir(targetDir, { recursive: true });
      await writeFile(path.join(targetDir, fileName), buffer);

      const privateStoragePath = path.posix.join(folderPrefix, fileName);
      const proxyEndpoint = bucket === "ktp-private" ? "/api/files/ktp" : "/api/files/payment-proof";
      return NextResponse.json({
        storage_path: privateStoragePath,
        image_url: `${proxyEndpoint}?path=${encodeURIComponent(privateStoragePath)}`,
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
