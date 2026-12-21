import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export default function PrivasiPage() {
  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-10">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-zinc-600 hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke KostKita
        </Link>

        <div className="rounded-3xl border border-zinc-200 bg-white p-6 sm:p-10 shadow-xs space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-[#0F5BFF]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">Kebijakan Privasi</h1>
              <p className="text-xs text-zinc-500">Pembaruan terakhir: Desember 2026</p>
            </div>
          </div>

          <div className="space-y-4 text-sm text-zinc-700 leading-relaxed">
            <section className="space-y-1.5">
              <h2 className="font-bold text-zinc-900">1. Data yang Kami Kumpulkan</h2>
              <p>
                KostKita mengumpulkan data pendaftaran (nama lengkap, alamat email, nomor WhatsApp, kota) serta data operasional kos yang diinput oleh Mitra dan pencari kos untuk memfasilitasi pemesanan kamar dan penagihan.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-bold text-zinc-900">2. Perlindungan Foto KTP &amp; Dokumen Jaminan</h2>
              <p>
                Foto KTP atau identitas jaminan yang diunggah saat mengajukan sewa kamar disimpan di penyimpanan privat terautentikasi (<code>ktp-private</code>). File tersebut hanya dapat diakses oleh user pengirim, Mitra pemilik kos yang bersangkutan, dan Administrator yang berwenang.
              </p>
              <p>
                <strong>Penghapusan Otomatis:</strong> Ketika penghuni ditandai keluar dari kamar (status kamar kembali kosong) atau pengajuan sewa ditolak/dibatalkan, file Foto KTP tersebut akan otomatis dihapus dari server penyimpanan dan tautannya dibersihkan dari database.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-bold text-zinc-900">3. Bukti Pembayaran &amp; Keamanan Akun</h2>
              <p>
                Bukti pembayaran tagihan dan langganan disimpan secara privat dan hanya dapat dilihat oleh pihak terkait untuk keperluan verifikasi. Password pengguna dienkripsi menggunakan hashing satu arah dan sesi login dilindungi cookie terproteksi.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-bold text-zinc-900">4. Kontak &amp; Permintaan Penghapusan Data</h2>
              <p>
                Jika Anda ingin memperbarui atau menghapus data akun Anda, silakan hubungi tim KostKita melalui menu Profil atau email resmi layanan kami.
              </p>
            </section>
          </div>

          <div className="border-t border-zinc-100 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span>© {new Date().getFullYear()} KostKita · Di bawah naungan Arvanta Studio</span>
            <Link href="/syarat" className="font-semibold text-[#0F5BFF] hover:underline">
              Lihat Syarat &amp; Ketentuan
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
