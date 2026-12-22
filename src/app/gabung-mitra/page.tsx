import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { getCurrentUserContext } from "@/lib/auth/session";
import { query } from "@/lib/db/mysql";
import { formatRupiah } from "@/lib/utils";
import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";
import { DemoConsultButton } from "@/components/marketplace/demo-consult-modal";
import type { Package, PackageFeature } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function GabungMitraPage() {
  const [userCtx, packages, features] = await Promise.all([
    getCurrentUserContext(),
    query<Package>("SELECT * FROM packages WHERE is_active = 1 ORDER BY sort_order ASC, monthly_price ASC"),
    query<PackageFeature>("SELECT * FROM package_features WHERE is_enabled = 1"),
  ]);

  const featureMap = new Map<string, PackageFeature[]>();
  for (const f of features) {
    const list = featureMap.get(f.package_id) ?? [];
    list.push(f);
    featureMap.set(f.package_id, list);
  }

  return (
    <div className="min-h-screen bg-white pb-24 md:pb-12">
      <MarketplaceNav
        isLoggedIn={Boolean(userCtx)}
        userRole={userCtx?.role ?? null}
      />

      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10 py-8 sm:py-12 space-y-12">
        {/* Hero */}
        <section className="rounded-[28px] bg-gradient-to-br from-[#0B1D3A] via-[#122B56] to-[#0F4CD6] p-6 sm:p-10 text-white shadow-xl">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-sky-100">
              <Sparkles className="h-3.5 w-3.5" />
              Untuk Pemilik &amp; Pengelola Kos
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              Kelola Kos Lebih Rapi, Dapat Penyewa Lebih Cepat
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Tampilkan kos Anda di website &amp; aplikasi Android KostKita, lengkapi dengan tagihan QR unik per kamar, arsip KTP jaminan privat, dan laporan keuangan otomatis.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#0F5BFF] shadow-lg hover:bg-slate-100 transition-colors"
              >
                Coba Gratis 1 Bulan
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="/downloads/KostKita-v1.2.0.apk"
                download="KostKita-v1.2.0.apk"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                Download Aplikasi (.APK)
              </a>
              <DemoConsultButton className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer" />
            </div>
          </div>
        </section>

        {/* Cara Kerja Uji Coba 1 Bulan */}
        <section className="rounded-3xl border border-amber-200 bg-amber-50/70 p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2.5 text-amber-950">
            <Clock className="h-5 w-5 text-amber-600 shrink-0" />
            <h2 className="text-lg sm:text-xl font-bold">
              Skema Uji Coba 1 Bulan &amp; Berlangganan
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-amber-950/90">
            <div className="rounded-2xl bg-white p-4 border border-amber-100 space-y-1">
              <p className="font-bold text-slate-900">1. Gratis 30 Hari Penuh</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Begitu mendaftar sebagai Mitra, semua fitur manajemen kamar &amp; penayangan di marketplace langsung aktif gratis selama 1 bulan penuh.
              </p>
            </div>
            <div className="rounded-2xl bg-white p-4 border border-amber-100 space-y-1">
              <p className="font-bold text-slate-900">2. Otomatis Tertutup Setelah 1 Bulan</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Jika masa uji coba 30 hari berakhir dan belum berlangganan, akses penuh dan penayangan kos akan otomatis tertutup sementara.
              </p>
            </div>
            <div className="rounded-2xl bg-white p-4 border border-amber-100 space-y-1">
              <p className="font-bold text-slate-900">3. Mulai Rp 79.000 / Bulan</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Lanjutkan berlangganan mulai 79k/bulan tanpa potongan komisi per kamar terisi. Tim fasilitator kami siap bantu input foto &amp; data kos.
              </p>
            </div>
          </div>
        </section>

        {/* Keunggulan Utama */}
        <section className="space-y-5">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
            Fitur Lengkap untuk Mitra KostKita
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: Building2,
                title: "Halaman Brand Kos",
                desc: "Tampilkan profil usaha kos, foto properti, fasilitas, dan ketersediaan kamar real-time.",
              },
              {
                icon: QrCode,
                title: "QR Unik & QRIS Dinamis",
                desc: "Setiap kamar punya link tagihan & QR pembayaran praktis tanpa salah nominal.",
              },
              {
                icon: ShieldCheck,
                title: "KTP Jaminan Privat",
                desc: "User bisa upload KTP saat pesan kamar; hanya bisa dilihat pemilik kos & otomatis terhapus saat keluar.",
              },
              {
                icon: Users,
                title: "Dibantu Tim Fasilitator",
                desc: "Tim kami siap membantu menginputkan foto kos, fasilitas, dan alamat lengkap Anda.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5 shadow-xs"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0F5BFF]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Daftar Paket Harga */}
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Pilihan Paket Langganan Mitra
              </h2>
              <p className="text-sm text-slate-500">
                Daftar hari ini tetap gratis 1 bulan penuh sebelum memilih paket.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1">
              <CreditCard className="h-3.5 w-3.5" />
              0% Komisi per Transaksi Sewa
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {packages.map((pkg, idx) => {
              const pkgFeatures = featureMap.get(pkg.id) ?? [];
              const highlighted = idx === 1 || packages.length === 1;
              return (
                <div
                  key={pkg.id}
                  className={`flex flex-col justify-between rounded-3xl border p-6 space-y-5 ${
                    highlighted
                      ? "border-[#0F5BFF] bg-blue-50/30 shadow-md"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-slate-900">{pkg.name}</h3>
                      {highlighted && (
                        <span className="rounded-full bg-[#0F5BFF] px-2.5 py-0.5 text-[10px] font-bold text-white">
                          Populer
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">{pkg.description}</p>
                    <div>
                      <p className="text-2xl font-extrabold text-slate-900">
                        {formatRupiah(pkg.monthly_price)}
                        <span className="text-xs font-medium text-slate-500"> /bulan</span>
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Atau {formatRupiah(pkg.yearly_price)} /tahun
                      </p>
                    </div>
                    <ul className="space-y-2 pt-2 border-t border-slate-100 text-xs text-slate-700">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>Maks. {pkg.max_rooms} kamar</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>Maks. {pkg.max_properties} properti kos</span>
                      </li>
                      {pkgFeatures.map((f) => (
                        <li key={f.id} className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>{f.feature_label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/register"
                    className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition-colors ${
                      highlighted
                        ? "bg-[#0F5BFF] text-white hover:bg-[#0B49D1]"
                        : "bg-slate-900 text-white hover:bg-slate-800"
                    }`}
                  >
                    Mulai Gratis 1 Bulan
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        <footer className="border-t border-slate-100 pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} Kost Kita ·{" "}
            <span className="font-semibold text-slate-700">Di bawah naungan Arvanta Studio</span>
          </p>
          <div className="flex items-center gap-4">
            <Link href="/privasi" className="hover:text-[#0F5BFF]">Kebijakan Privasi</Link>
            <Link href="/syarat" className="hover:text-[#0F5BFF]">Syarat &amp; Ketentuan</Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
