# KostKita SaaS — Multi-Tenant Kost Marketplace & Subscription Platform (Laragon MySQL Edition)

Aplikasi SaaS marketplace pencarian dan manajemen kos multi-tenant berbasis **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, dan **Laragon MySQL 8.0** (dengan autentikasi JWT HTTP-only cookie, `bcryptjs`, penyimpanan file lokal, serta **Server-Sent Events (SSE)** untuk sinkronisasi realtime tanpa refresh) dan pembayaran **QRIS Manual** tanpa payment gateway API.

## Fitur Utama

1. **Marketplace Pencari Kos (`/`, `/kos/[slug]`, `/favorit`, `/bandingkan`, `/profil`)**
   - Pencarian kos berdasarkan nama, kota, kecamatan, kategori (Putra/Putri/Campur/Eksklusif/Dekat Kampus/Kantor), rentang harga, skema sewa, ketersediaan kamar, dan fasilitas.
   - **Realtime Sync via SSE (`/api/realtime/stream`)** — perubahan harga, ketersediaan kamar, publikasi properti baru (setelah pembayaran QRIS disetujui), dan properti kedaluwarsa langsung tampil tanpa refresh halaman.
   - Halaman detail kos dengan galeri foto, daftar kamar, peta lokasi, simpan favorit, bandingkan kos, dan tombol WhatsApp yang mencatat calon penyewa.

2. **Multi-Tenant Brand Mitra (`/kost/[slug]`)**
   - Setiap mitra memiliki halaman publik khusus dengan nama brand, logo, foto sampul, warna utama, deskripsi, lokasi, dan kontak sendiri.
   - Otomatis nonaktif jika langganan mitra berakhir (`expired`), tanpa menghapus data kamar/foto.

3. **Dashboard Mitra (`/mitra/*`)**
   - 11 menu lengkap: Dashboard, Brand Saya (+ live preview), Properti Saya, Data Kamar, Galeri Foto, Calon Penyewa, Statistik, Langganan, Pembayaran, Notifikasi, Pengaturan Akun.
   - **Penguncian Kuota Kamar Ketat** di backend API dan MySQL trigger (`trg_enforce_room_quota`).
   - **Pemisahan Kuota Kamar & Foto**: unggah banyak foto per kamar (kompresi WebP otomatis, drag-and-drop reorder, set foto utama) tanpa memotong kuota kamar.
   - **Feature Entitlements**: fitur premium terkunci (`🔒`) sesuai paket aktif.

4. **Pembayaran QRIS Manual & Super Admin (`/admin/*`)**
   - Tanpa payment gateway API. Mitra membuat invoice, scan QRIS platform, dan unggah bukti transfer ke penyimpanan privat lokal.
   - Super Admin memverifikasi transaksi dalam transaksi MySQL atomik, mengelola paket & fitur, mengelola mitra, dan mengganti gambar QRIS/instruksi dari dashboard tanpa mengubah kode.

---

## Panduan Instalasi & Konfigurasi (Laragon)

### 1. Jalankan MySQL di Laragon
1. Buka aplikasi **Laragon** dan klik **Start All** (pastikan service **MySQL 8.0** berjalan di port `3306`).
2. Buka **HeidiSQL / phpMyAdmin / Terminal MySQL** di Laragon, lalu jalankan file SQL secara berurutan:
   - `database/mysql/001_schema.sql` (Membuat database `kostkita_saas`, 24 tabel, trigger kuota & sinkronisasi agregat)
   - `database/mysql/002_seed.sql` (Mengisi paket Starter/Business/Professional/Enterprise, fitur paket, fasilitas, dan konfigurasi QRIS default)

### 2. Environment Variables
Salin `.env.example` menjadi `.env.local`:

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=kostkita_saas
JWT_SECRET=kostkita-local-dev-secret-change-in-production-32chars
NEXT_PUBLIC_APP_URL=http://localhost:3000
CRON_SECRET=your-random-cron-secret
```

### 3. Buat Akun Super Admin Pertama
1. Jalankan `npm run dev` lalu daftar akun melalui `/register`.
2. Jalankan SQL berikut di Laragon MySQL untuk mengangkat user tersebut menjadi `super_admin`:
   ```sql
   USE kostkita_saas;
   UPDATE user_roles ur
   JOIN users u ON u.id = ur.user_id
   SET ur.role = 'super_admin'
   WHERE u.email = 'admin@domainanda.com';
   ```
3. Login di `/login` dan buka `/admin/pengaturan` untuk mengunggah gambar QRIS resmi platform Anda.

### 4. Pengujian & Build
```bash
npm test
npm run lint
npm run build
```
