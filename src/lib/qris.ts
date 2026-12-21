import jsQR from "jsqr";

function crc16Ccitt(str: string): string {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

interface TlvTag {
  tag: string;
  value: string;
}

function parseEmvTlv(payload: string): TlvTag[] | null {
  const tags: TlvTag[] = [];
  let idx = 0;
  while (idx < payload.length) {
    if (idx + 4 > payload.length) return null;
    const tag = payload.slice(idx, idx + 2);
    const len = Number(payload.slice(idx + 2, idx + 4));
    if (Number.isNaN(len) || idx + 4 + len > payload.length) return null;
    const value = payload.slice(idx + 4, idx + 4 + len);
    tags.push({ tag, value });
    idx += 4 + len;
  }
  return tags;
}

function formatTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, "0");
  return `${tag}${len}${value}`;
}

/**
 * Converts a static EMVCo QRIS payload into a dynamic QRIS payload
 * with the exact Rupiah transaction amount embedded (Tag 54) and CRC16 recalculated (Tag 63).
 */
export function buildDynamicQrisPayload(staticPayload: string, amount: number): string | null {
  const clean = staticPayload.trim();
  const rounded = Math.round(amount);
  if (!clean.startsWith("0002") || rounded <= 0) return null;

  const parsed = parseEmvTlv(clean);
  if (!parsed || parsed.length === 0) return null;

  const filtered = parsed.filter((t) => t.tag !== "63" && t.tag !== "54");

  const out: TlvTag[] = [];
  let insertedAmount = false;

  for (const item of filtered) {
    if (item.tag === "01") {
      // 12 = Dynamic QRIS
      out.push({ tag: "01", value: "12" });
      continue;
    }

    // Insert Tag 54 (Transaction Amount) right before Tag 58 (Country Code)
    if (!insertedAmount && Number(item.tag) >= 58) {
      out.push({ tag: "54", value: String(rounded) });
      insertedAmount = true;
    }

    out.push(item);
  }

  if (!insertedAmount) {
    out.push({ tag: "54", value: String(rounded) });
  }

  const bodyWithoutCrc = out.map((t) => formatTlv(t.tag, t.value)).join("") + "6304";
  const crc = crc16Ccitt(bodyWithoutCrc);
  return `${bodyWithoutCrc}${crc}`;
}

/**
 * Decodes a QR code string from an image URL in the browser using an offscreen canvas.
 */
export async function decodeQrFromImageUrl(imageUrl: string): Promise<string | null> {
  if (typeof window === "undefined" || !imageUrl) return null;

  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        resolve(code?.data ?? null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
}
