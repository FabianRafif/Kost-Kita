import crypto from "crypto";
import { unlink } from "fs/promises";
import path from "path";

/**
 * Deletes a locally stored `/uploads/...` file or a Cloudinary asset when
 * a tenant checks out or a booking is rejected/cancelled.
 */
export async function deleteUploadedFileIfOwned(
  fileUrl: string | null | undefined
): Promise<void> {
  if (!fileUrl) return;
  const trimmed = fileUrl.trim();
  if (!trimmed) return;

  try {
    if (trimmed.startsWith("/uploads/")) {
      const safeRel = trimmed.replace(/^\/+/, "");
      const absPath = path.join(process.cwd(), "public", safeRel);
      const uploadsRoot = path.join(process.cwd(), "public", "uploads");
      if (absPath.startsWith(uploadsRoot)) {
        await unlink(absPath).catch(() => {});
      }
      return;
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
    if (!cloudName || !apiKey || !apiSecret) return;

    if (!trimmed.includes("res.cloudinary.com") || !trimmed.includes("/kostkita/")) {
      return;
    }

    // Extract public_id after `/upload/(v12345/)?` and strip extension
    const match = trimmed.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
    const publicId = match?.[1];
    if (!publicId) return;

    const timestamp = Math.floor(Date.now() / 1000);
    const signature = crypto
      .createHash("sha1")
      .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
      .digest("hex");

    const form = new FormData();
    form.append("public_id", publicId);
    form.append("timestamp", String(timestamp));
    form.append("api_key", apiKey);
    form.append("signature", signature);

    await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
      method: "POST",
      body: form,
    }).catch(() => {});
  } catch {
    // Best-effort cleanup; never block checkout flow
  }
}
