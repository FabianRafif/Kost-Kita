import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { normalizeWaDigits, parseProspectCsv, parseProspectExcelBuffer } from "./prospects-csv";

describe("normalizeWaDigits", () => {
  it("normalizes 62, +62, and 08 prefixes consistently", () => {
    expect(normalizeWaDigits("0812-3456-7890")).toBe("81234567890");
    expect(normalizeWaDigits("+62 812 3456 7890")).toBe("81234567890");
    expect(normalizeWaDigits("6281234567890")).toBe("81234567890");
  });
});

describe("parseProspectCsv", () => {
  it("parses comma-delimited CSV with Indonesian headers", () => {
    const csv =
      "\uFEFFnama_kos,kota,whatsapp,catatan\n" +
      '"Kos Melati, Indah",Medan,081234567890,Prospek baru\n' +
      "Kos Anggrek,Bandung,628987654321,\n";

    const rows = parseProspectCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      kost_name: "Kos Melati, Indah",
      city: "Medan",
      whatsapp_number: "081234567890",
      notes: "Prospek baru",
      status: "belum_dihubungi",
    });
    expect(rows[1].kost_name).toBe("Kos Anggrek");
  });

  it("parses semicolon-delimited Excel CSV", () => {
    const csv =
      "Nama Kos;Kota;No WA;Status\n" +
      "Green Village;Medan;081262943812;sudah_ditawari\n";

    const rows = parseProspectCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kost_name: "Green Village",
      city: "Medan",
      whatsapp_number: "081262943812",
      status: "sudah_ditawari",
    });
  });

  it("returns empty array when required kost_name column is missing", () => {
    const csv = "kota,whatsapp\nMedan,081234567890\n";
    expect(parseProspectCsv(csv)).toEqual([]);
  });
});

describe("parseProspectExcelBuffer", () => {
  it("parses .xlsx workbook buffer into prospect rows", () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ["Nama Kos", "Kota", "No WA", "Catatan"],
      ["Kos Nusantara", "Medan", "081234567899", "Dari file Excel"],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, "Prospek");
    const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;

    const rows = parseProspectExcelBuffer(out);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      kost_name: "Kos Nusantara",
      city: "Medan",
      whatsapp_number: "081234567899",
      notes: "Dari file Excel",
    });
  });

  it("maps punctuated phone/telepon headers like No. Telepon", () => {
    const csv = "Nama Kos,Alamat,No. Telepon\nKOST MALIK,Jl. Nusa Indah,0812-6294-3812\n";
    const rows = parseProspectCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].whatsapp_number).toBe("0812-6294-3812");
    expect(rows[0].google_maps_url).toContain("https://www.google.com/maps/search/?api=1&query=");
  });

  it("extracts phone number from unmapped columns as fallback", () => {
    const csv = "Nama Kos,Alamat,Info Tambahan\nTW Kost Dumai,Jl. Ali Akbar,+62 812-3456-7890\n";
    const rows = parseProspectCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].whatsapp_number).toBe("+62 812-3456-7890");
  });

  it("restores leading zero when Excel stripped it from 8xxx phone numbers", () => {
    const csv = "Nama Kos,No WA\nKOST MALIK,81262943812\n";
    const rows = parseProspectCsv(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].whatsapp_number).toBe("081262943812");
  });

  it("classifies Status Mitra categories and strips map icon glyphs", () => {
    const csv =
      "Nama Kost,Kota,No WA Aktif,Status Mitra,Website/Aplikasi,Alamat,Rating\n" +
      'Kost Darma,Banda Aceh,6282272801149,Punya Website Mandiri,http://kamar-kost.blogspot.com,"\uE0C8 Jl. Dharma No.10A","4,5"\n' +
      "KOST.HAN,Banda Aceh,6281214170898,Belum Mitra (Hanya Sosmed/WA),https://instagram.com/kost.han,Jl. Bandung,4.8\n" +
      "KHANAKA KOST,Banda Aceh,6281266551965,Sudah Mitra (mamikos.com),https://mamikos.com/room/1,Jl. Adee,4.9\n" +
      "Idaman Kost,Banda Aceh,6282215002560,Belum Mitra Website/Aplikasi,,Jl. AMD,4.8\n";
    const rows = parseProspectCsv(csv);
    expect(rows).toHaveLength(4);
    expect(rows[0].mitra_category).toBe("website_mandiri");
    expect(rows[0].address).toBe("Jl. Dharma No.10A");
    expect(rows[0].rating).toBe("4,5");
    expect(rows[1].mitra_category).toBe("hanya_sosmed");
    expect(rows[2].mitra_category).toBe("sudah_mitra_lain");
    expect(rows[3].mitra_category).toBe("belum_mitra");
  });
});
