import { NextResponse } from "next/server";
import { query } from "@/lib/db/mysql";

export interface RunningTextConfig {
  is_active: boolean;
  text: string;
}

export interface PromoConfig {
  is_published: boolean;
  badge: string;
  title: string;
  description: string;
  discount_label: string;
  promo_code: string;
  valid_until: string;
  mitra_wa_message: string;
}

export interface AdBannerItem {
  id: string;
  is_active: boolean;
  badge: string;
  title: string;
  subtitle: string;
  cta_label: string;
  cta_href: string;
  image_url: string;
}

export const DEFAULT_RUNNING_TEXT: RunningTextConfig = {
  is_active: true,
  text: "Selamat datang di Kost Kita — Temukan kos nyaman, foto asli, dan bayar tagihan kamar praktis pakai QR!",
};

export const DEFAULT_PROMO: PromoConfig = {
  is_published: false,
  badge: "Promo Spesial Akhir Tahun",
  title: "Diskon Sewa Kos Bulan Pertama Hingga 20%",
  description: "Nikmati potongan harga spesial untuk penghuni baru di kos mitra pilihan Kost Kita.",
  discount_label: "HEMAT 20%",
  promo_code: "KOSTKITA20",
  valid_until: "31 Desember 2026",
  mitra_wa_message:
    "Halo Mitra Kost Kita! Bakal ada promo nasional nih: Diskon Sewa Kos Bulan Pertama Hingga 20% (kode: KOSTKITA20). Yuk siapkan kamar kosong kamu sebelum promo kami tayangkan ke publik!",
};

export const DEFAULT_AD_BANNERS: AdBannerItem[] = [
  {
    id: "promo-kos",
    is_active: true,
    badge: "Iklan Pilihan",
    title: "Kos Nyaman Dekat Kampus, Mulai 1 Jutaan/Bulan",
    subtitle: "Cek ketersediaan kamar real-time & ajukan sewa langsung dari HP kamu.",
    cta_label: "Lihat Kos",
    cta_href: "#daftar-kos",
    image_url:
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=80",
  },
  {
    id: "qr-kamar",
    is_active: true,
    badge: "Fitur Unggulan",
    title: "Bayar Tagihan Kos Praktis Pakai QR Unik Kamar",
    subtitle: "Scan QR di kamar, transfer langsung ke rekening pemilik, dan unduh bukti PDF.",
    cta_label: "Pelajari",
    cta_href: "/tagihan/mawar-a1-ugm",
    image_url:
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1400&q=80",
  },
  {
    id: "mitra-kost",
    is_active: true,
    badge: "Untuk Pemilik Kos",
    title: "Kelola Banyak Kamar Kos Lebih Rapi & Otomatis",
    subtitle: "Dapatkan halaman brand sendiri, tagihan otomatis 1 klik, dan laporan keuangan.",
    cta_label: "Gabung Mitra",
    cta_href: "/register",
    image_url:
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1400&q=80",
  },
];

export async function GET() {
  const rows = await query<{ setting_key: string; setting_value: string | Record<string, unknown> }>(
    "SELECT setting_key, setting_value FROM platform_settings WHERE setting_key IN ('running_text_config', 'promo_config', 'ad_banners')"
  );

  let runningText = DEFAULT_RUNNING_TEXT;
  let promo = DEFAULT_PROMO;
  let adBanners: AdBannerItem[] = DEFAULT_AD_BANNERS;

  for (const r of rows) {
    const val = typeof r.setting_value === "string" ? JSON.parse(r.setting_value) : r.setting_value;
    if (r.setting_key === "running_text_config" && val) {
      runningText = { ...DEFAULT_RUNNING_TEXT, ...val };
    }
    if (r.setting_key === "promo_config" && val) {
      promo = { ...DEFAULT_PROMO, ...val };
    }
    if (r.setting_key === "ad_banners" && Array.isArray(val)) {
      adBanners = val as AdBannerItem[];
    }
  }

  return NextResponse.json({
    runningText: runningText.is_active ? runningText : null,
    promo: promo.is_published ? promo : null,
    adBanners: adBanners.filter((b) => b.is_active),
  });
}
