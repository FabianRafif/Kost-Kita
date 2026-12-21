import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export default function SyaratPage() {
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
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">Syarat &amp; Ketentuan</h1>
              <p className="text-xs text-zinc-500">Pembaruan terakhir: Desember 2026</p>
            </div>
          </div>

          <div className="space-y-4 text-sm text-zinc-700 leading-relaxed">
            <section className="space-y-1.5">
              <h2 className="font-bold text-zinc-900">1. Ruang Lingkup Layanan</h2>
              <p>
                KostKita adalah platform marketplace pencarian kos dan perangkat lunak manajemen operasional kos (SaaS) di bawah naungan <strong>Arvanta Studio</strong>. Transaksi sewa-menyewa kamar terjadi langsung antara Pencari Kos dan Mitra pemilik kos.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-bold text-zinc-900">2. Masa Uji Coba &amp; Langganan Mitra</h2>
              <p>
                Mitra baru mendapatkan masa uji coba gratis selama <strong>1 bulan (30 hari)</strong>. Setelah masa uji coba berakhir, akses fitur penuh dan penayangan listing kos akan otomatis tertutup hingga Mitra memilih dan melunasi paket berlangganan (mulai dari Rp 79.000/bulan).
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-bold text-zinc-900">3. Keakuratan Data &amp; Properti Demo</h2>
              <p>
                Mitra wajib memastikan foto, harga, fasilitas, dan alamat properti yang dimasukkan sesuai kondisi asli. Properti berlabel <em>&quot;Hanya Contoh,Tidak Untuk di pesan&quot;</em> merupakan contoh tampilan sistem dan tidak dapat dipesan.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="font-bold text-zinc-900">4. Larangan Penyalahgunaan</h2>
              <p>
                Pengguna dilarang mengunggah konten palsu, melakukan spam, atau menyalahgunakan data identitas penghuni di luar keperluan administrasi sewa kamar. Admin berhak menangguhkan akun yang melanggar ketentuan.
              </p>
            </section>
          </div>

          <div className="border-t border-zinc-100 pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span>© {new Date().getFullYear()} KostKita · Di bawah naungan Arvanta Studio</span>
            <Link href="/privasi" className="font-semibold text-[#0F5BFF] hover:underline">
              Lihat Kebijakan Privasi
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
