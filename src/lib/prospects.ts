import { execute, query } from "@/lib/db/mysql";

function normalizeWaDigits(raw: string | null | undefined): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits.slice(2);
  if (digits.startsWith("0")) return digits.slice(1);
  return digits;
}

/**
 * Automatically updates matching `mitra_prospects` status in CRM
 * when a prospect registers (`uji_coba`) or completes subscription payment (`berlangganan`).
 */
export async function syncMitraProspectStatus({
  whatsappNumber,
  businessName,
  nextStatus,
}: {
  whatsappNumber?: string | null;
  businessName?: string | null;
  nextStatus: "uji_coba" | "berlangganan";
}): Promise<void> {
  try {
    const waCore = normalizeWaDigits(whatsappNumber);
    const bizLower = String(businessName ?? "").trim().toLowerCase();
    if (!waCore && !bizLower) return;

    const rows = await query<{
      id: string;
      kost_name: string;
      whatsapp_number: string;
      status: string;
    }>("SELECT id, kost_name, whatsapp_number, status FROM mitra_prospects");

    for (const p of rows) {
      const pWa = normalizeWaDigits(p.whatsapp_number);
      const waMatch = waCore.length >= 8 && pWa.length >= 8 && waCore === pWa;
      const nameMatch = bizLower.length >= 4 && p.kost_name.trim().toLowerCase() === bizLower;

      if (!waMatch && !nameMatch) continue;
      if (p.status === "berlangganan" && nextStatus === "uji_coba") continue;

      await execute(
        "UPDATE mitra_prospects SET status = ?, updated_at = NOW() WHERE id = ?",
        [nextStatus, p.id]
      );
    }
  } catch {
    // Best-effort CRM sync; never block registration or payment verification
  }
}
