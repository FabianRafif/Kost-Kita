import * as XLSX from "xlsx";

export const VALID_PROSPECT_STATUSES = [
  "belum_dihubungi",
  "sudah_ditawari",
  "uji_coba",
  "berlangganan",
  "ditolak",
] as const;

export type ProspectStatusValue = (typeof VALID_PROSPECT_STATUSES)[number];

export type MitraCategoryValue =
  | "belum_mitra"
  | "hanya_sosmed"
  | "website_mandiri"
  | "sudah_mitra_lain"
  | "";

export interface ParsedProspectRow {
  kost_name: string;
  city: string;
  address: string;
  whatsapp_number: string;
  google_maps_url: string;
  notes: string;
  status: ProspectStatusValue;
  mitra_category: MitraCategoryValue;
  website_url: string;
  rating: string;
}

export function classifyMitraCategory(
  rawStatusMitra?: string | null,
  websiteUrl?: string | null
): MitraCategoryValue {
  const s = String(rawStatusMitra ?? "").trim().toLowerCase();
  if (s.includes("sudah mitra")) return "sudah_mitra_lain";
  if (s.includes("website mandiri")) return "website_mandiri";
  if (s.includes("sosmed") || s.includes("hanya")) return "hanya_sosmed";
  if (s.includes("belum mitra")) return "belum_mitra";

  const w = String(websiteUrl ?? "").trim().toLowerCase();
  if (!w) return s ? "belum_mitra" : "";
  if (w.includes("mamikos") || w.includes("rukita") || w.includes("infokost")) {
    return "sudah_mitra_lain";
  }
  if (
    w.includes("instagram.com") ||
    w.includes("tiktok.com") ||
    w.includes("facebook.com") ||
    w.includes("wa.me") ||
    w.includes("whatsapp.com")
  ) {
    return "hanya_sosmed";
  }
  return "website_mandiri";
}

export function buildGoogleMapsSearchUrl(
  kostName: string,
  address?: string | null,
  city?: string | null
): string {
  const q = [kostName, address, city]
    .map((v) => String(v ?? "").trim())
    .filter(Boolean)
    .join(", ");
  if (!q) return "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

export function normalizeWaDigits(raw: string | null | undefined): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits.slice(2);
  if (digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function normalizeHeader(h: string): string {
  return h
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[.\s\-\/()]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function mapHeaderField(norm: string): keyof ParsedProspectRow | null {
  if (
    [
      "kost_name",
      "nama_kos",
      "nama_kost",
      "nama",
      "kos",
      "kost",
      "properti",
      "name",
      "title",
      "business_name",
      "nama_usaha",
    ].includes(norm)
  ) {
    return "kost_name";
  }
  if (["city", "kota", "daerah", "wilayah", "kabupaten", "kota_kabupaten"].includes(norm)) {
    return "city";
  }
  if (["address", "alamat", "lokasi", "alamat_lengkap", "full_address", "street"].includes(norm)) {
    return "address";
  }
  if (
    [
      "whatsapp_number",
      "whatsapp",
      "wa",
      "no_wa",
      "nomor_wa",
      "wa_number",
      "telepon",
      "no_telepon",
      "nomor_telepon",
      "telp",
      "no_telp",
      "nomor_telp",
      "tlp",
      "no_tlp",
      "no_hp",
      "nomor_hp",
      "hp",
      "phone",
      "phone_number",
      "telephone",
      "mobile",
      "cell",
      "kontak",
      "contact",
      "nomor",
      "no",
      "call",
      "tel",
    ].includes(norm) ||
    norm.includes("whatsapp") ||
    norm.includes("telepon") ||
    norm.includes("phone") ||
    norm.includes("telp") ||
    norm.includes("hp")
  ) {
    return "whatsapp_number";
  }
  if (
    [
      "google_maps_url",
      "maps",
      "google_maps",
      "link_maps",
      "url_maps",
      "gmaps",
      "link_gmaps",
      "place_url",
      "maps_url",
      "href",
      "url",
      "link",
    ].includes(norm) ||
    norm.includes("maps")
  ) {
    return "google_maps_url";
  }
  if (
    ["status_mitra", "kategori_mitra", "mitra_category"].includes(norm)
  ) {
    return "mitra_category";
  }
  if (
    ["website_aplikasi", "website", "aplikasi", "sosmed", "website_url"].includes(norm)
  ) {
    return "website_url";
  }
  if (["rating", "bintang"].includes(norm)) {
    return "rating";
  }
  if (["notes", "catatan", "keterangan", "kategori_keyword"].includes(norm)) {
    return "notes";
  }
  if (["status"].includes(norm)) {
    return "status";
  }
  return null;
}

/**
 * Parses CSV text exported from Excel (`,` or `;` delimiter) or Google Sheets
 * into normalized prospect rows ready for bulk import.
 */
export function parseProspectCsv(csvText: string): ParsedProspectRow[] {
  const cleaned = csvText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = cleaned.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headerLine = lines[0];
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semiCount = (headerLine.match(/;/g) ?? []).length;
  const delimiter = semiCount > commaCount ? ";" : ",";

  return mapSpreadsheetMatrix(
    lines.map((l) => splitCsvLine(l, delimiter))
  );
}

function cleanScraperCell(val: string): string {
  return val.replace(/^[\uE000-\uF8FF➕📍📞☎•\s]+/g, "").trim();
}

function extractPhoneCandidate(val: string): string {
  const match = val.match(/(?:\+?62|0)[\d\s\-().]{7,18}\d/);
  if (match) return match[0].trim();
  const noZeroMatch = val.trim().match(/^8[\d\s\-().]{7,14}\d$/);
  if (noZeroMatch) return `0${noZeroMatch[0].trim()}`;
  return "";
}

function normalizeImportedPhone(val: string): string {
  const cleaned = cleanScraperCell(val);
  if (!cleaned) return "";
  if (/^8[\d\s\-().]{7,14}\d$/.test(cleaned)) {
    return `0${cleaned}`;
  }
  return cleaned;
}

function isGoogleMapsUrl(val: string): boolean {
  return /^https?:\/\/(?:www\.)?(?:google\.[^/]+\/maps|maps\.google\.|goo\.gl\/maps|maps\.app\.goo\.gl)/i.test(
    val.trim()
  );
}

function mapSpreadsheetMatrix(matrix: unknown[][]): ParsedProspectRow[] {
  if (matrix.length < 2) return [];

  const rawHeaders = matrix[0].map((cell) => String(cell ?? ""));
  const fieldMap = rawHeaders.map((h) => mapHeaderField(normalizeHeader(h)));

  if (!fieldMap.includes("kost_name")) {
    return [];
  }

  const rows: ParsedProspectRow[] = [];
  for (let i = 1; i < matrix.length; i += 1) {
    const cells = matrix[i] ?? [];
    const row: ParsedProspectRow = {
      kost_name: "",
      city: "",
      address: "",
      whatsapp_number: "",
      google_maps_url: "",
      notes: "",
      status: "belum_dihubungi",
      mitra_category: "",
      website_url: "",
      rating: "",
    };

    const unmappedValues: string[] = [];
    let rawStatusMitra = "";

    for (let c = 0; c < fieldMap.length; c += 1) {
      const key = fieldMap[c];
      const rawVal = String(cells[c] ?? "").trim();
      if (!key) {
        if (rawVal) unmappedValues.push(rawVal);
        continue;
      }
      const val = cleanScraperCell(rawVal);
      if (key === "status") {
        const lower = val.toLowerCase().replace(/\s+/g, "_");
        if ((VALID_PROSPECT_STATUSES as readonly string[]).includes(lower)) {
          row.status = lower as ProspectStatusValue;
        }
      } else if (key === "mitra_category") {
        rawStatusMitra = val;
      } else if (key === "whatsapp_number") {
        if (!row.whatsapp_number) {
          row.whatsapp_number = normalizeImportedPhone(val);
        }
      } else {
        row[key] = val;
      }
    }

    row.mitra_category = classifyMitraCategory(rawStatusMitra, row.website_url);

    if (!row.whatsapp_number) {
      for (const candidate of unmappedValues) {
        const phone = extractPhoneCandidate(candidate);
        if (phone) {
          row.whatsapp_number = phone;
          break;
        }
      }
    }

    if (!row.google_maps_url) {
      for (const candidate of unmappedValues) {
        if (isGoogleMapsUrl(candidate)) {
          row.google_maps_url = candidate.trim();
          break;
        }
      }
    }

    if (row.kost_name) {
      if (!row.google_maps_url) {
        row.google_maps_url = buildGoogleMapsSearchUrl(row.kost_name, row.address, row.city);
      }
      rows.push(row);
    }
  }

  return rows;
}

/**
 * Parses `.xlsx`, `.xls`, or `.ods` Excel workbook ArrayBuffer into prospect rows.
 */
export function parseProspectExcelBuffer(buffer: ArrayBuffer): ParsedProspectRow[] {
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  if (!sheet) return [];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
  return mapSpreadsheetMatrix(matrix);
}
