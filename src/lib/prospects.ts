import { execute, query } from "@/lib/db/mysql";
import { normalizeWaDigits } from "./prospects-csv";

export {
  VALID_PROSPECT_STATUSES,
  buildGoogleMapsSearchUrl,
  classifyMitraCategory,
  normalizeWaDigits,
  parseProspectCsv,
  type MitraCategoryValue,
  type ParsedProspectRow,
  type ProspectStatusValue,
} from "./prospects-csv";

let tableEnsured = false;

export async function ensureProspectsTable(): Promise<void> {
  if (tableEnsured) return;
  if (process.env.DATABASE_URL) {
    await execute(`
      CREATE TABLE IF NOT EXISTS mitra_prospects (
        id UUID PRIMARY KEY,
        kost_name VARCHAR(180) NOT NULL,
        city VARCHAR(120) NOT NULL DEFAULT '',
        address TEXT NOT NULL DEFAULT '',
        whatsapp_number VARCHAR(40) NOT NULL DEFAULT '',
        google_maps_url TEXT NOT NULL DEFAULT '',
        status VARCHAR(30) NOT NULL DEFAULT 'belum_dihubungi',
        notes TEXT NOT NULL DEFAULT '',
        mitra_category VARCHAR(60) NOT NULL DEFAULT '',
        website_url TEXT NOT NULL DEFAULT '',
        rating VARCHAR(20) NOT NULL DEFAULT '',
        created_by UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await execute(`
      ALTER TABLE mitra_prospects
        ADD COLUMN IF NOT EXISTS mitra_category VARCHAR(60) NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS website_url TEXT NOT NULL DEFAULT '',
        ADD COLUMN IF NOT EXISTS rating VARCHAR(20) NOT NULL DEFAULT ''
    `);
  } else {
    await execute(`
      CREATE TABLE IF NOT EXISTS mitra_prospects (
        id CHAR(36) PRIMARY KEY,
        kost_name VARCHAR(180) NOT NULL,
        city VARCHAR(120) NOT NULL DEFAULT '',
        address TEXT NOT NULL,
        whatsapp_number VARCHAR(40) NOT NULL DEFAULT '',
        google_maps_url TEXT NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'belum_dihubungi',
        notes TEXT NOT NULL,
        mitra_category VARCHAR(60) NOT NULL DEFAULT '',
        website_url TEXT NOT NULL,
        rating VARCHAR(20) NOT NULL DEFAULT '',
        created_by CHAR(36) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB
    `);
  }
  tableEnsured = true;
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
