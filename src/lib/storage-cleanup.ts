import crypto from "crypto";
import { unlink } from "fs/promises";
import path from "path";

async function destroyCloudinaryAsset(publicId: string, isAuthenticated: boolean) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret || !publicId) return;

  const timestamp = Math.floor(Date.now() / 1000);
  const sigPayload = isAuthenticated
    ? `public_id=${publicId}&timestamp=${timestamp}&type=authenticated${apiSecret}`
    : `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(sigPayload).digest("hex");

  const form = new FormData();
  form.append("public_id", publicId);
  form.append("timestamp", String(timestamp));
  form.append("api_key", apiKey);
  if (isAuthenticated) {
    form.append("type", "authenticated");
  }
  form.append("signature", signature);

  await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, {
    method: "POST",
    body: form,
  }).catch(() => {});
}

/**
 * Deletes a locally stored `/uploads/...` or `storage/ktp-private/...` file,
 * or a Cloudinary asset (public or authenticated) when a tenant checks out or booking is rejected.
 */
export async function deleteUploadedFileIfOwned(
  fileUrl: string | null | undefined
): Promise<void> {
  if (!fileUrl) return;
  const trimmed = fileUrl.trim();
  if (!trimmed) return;

  try {
    if (trimmed.startsWith("/api/files/ktp?")) {
      const parsed = new URL(trimmed, "http://localhost");
      const rawPath = (parsed.searchParams.get("path") ?? "").replace(/\.\./g, "").replace(/^\/+/, "");
      if (!rawPath) return;

      if (rawPath.startsWith("cld:")) {
        const withoutExt = rawPath.slice(4).replace(/\.[a-zA-Z0-9]+$/, "");
        await destroyCloudinaryAsset(withoutExt, true);
      } else {
        const rootDir = path.join(process.cwd(), "storage", "ktp-private");
        const absPath = path.join(rootDir, rawPath);
        if (absPath.startsWith(rootDir)) {
          await unlink(absPath).catch(() => {});
        }
      }
      return;
    }

    if (trimmed.startsWith("/uploads/")) {
      const safeRel = trimmed.replace(/^\/+/, "");
      const absPath = path.join(process.cwd(), "public", safeRel);
      const uploadsRoot = path.join(process.cwd(), "public", "uploads");
      if (absPath.startsWith(uploadsRoot)) {
        await unlink(absPath).catch(() => {});
      }
      return;
    }

    if (trimmed.includes("res.cloudinary.com") && trimmed.includes("/kostkita/")) {
      const isAuth = trimmed.includes("/authenticated/");
      const match = trimmed.match(/\/(?:upload|authenticated)\/(?:s--[^/]+--\/)?(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
      const publicId = match?.[1];
      if (publicId) {
        await destroyCloudinaryAsset(publicId, isAuth);
      }
    }
  } catch {
    // Best-effort cleanup; never block checkout flow
  }
}
