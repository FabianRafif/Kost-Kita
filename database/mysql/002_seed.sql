-- ============================================================================
-- KostKita SaaS: Laragon MySQL 8.0 Seed Data
-- ============================================================================
USE kostkita_saas;

-- 1. Seed Packages
INSERT INTO packages (id, code, name, description, max_rooms, max_properties, storage_limit_mb, monthly_price, yearly_price, is_active, sort_order)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'starter', 'Starter', 'Cocok untuk pemilik kos pemula dengan 1 properti kecil.', 10, 1, 500, 79000, 790000, 1, 1),
  ('10000000-0000-4000-8000-000000000002', 'business', 'Business', 'Ideal untuk pemilik kos berkembang dengan statistik & calon penyewa.', 30, 3, 2000, 149000, 1490000, 1, 2),
  ('10000000-0000-4000-8000-000000000003', 'professional', 'Professional', 'Untuk pengelola multi-properti dengan analitik lanjutan.', 50, 10, 5000, 229000, 2290000, 1, 3),
  ('10000000-0000-4000-8000-000000000004', 'enterprise', 'Enterprise', 'Skala bisnis penuh dengan kapasitas kamar maksimal & semua fitur.', 100, 25, 15000, 399000, 3990000, 1, 4)
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  max_rooms = VALUES(max_rooms),
  max_properties = VALUES(max_properties),
  storage_limit_mb = VALUES(storage_limit_mb),
  monthly_price = VALUES(monthly_price),
  yearly_price = VALUES(yearly_price);

-- 2. Seed Package Features
INSERT IGNORE INTO package_features (id, package_id, feature_key, feature_label, is_enabled)
SELECT
  UUID(),
  p.id,
  f.feature_key,
  f.feature_label,
  CASE
    WHEN p.code = 'starter' THEN f.feature_key IN ('basic_stats', 'custom_brand')
    WHEN p.code = 'business' THEN f.feature_key IN ('basic_stats', 'custom_brand', 'visitor_stats', 'lead_management')
    WHEN p.code = 'professional' THEN f.feature_key IN ('basic_stats', 'custom_brand', 'visitor_stats', 'lead_management', 'advanced_analytics', 'multi_property')
    WHEN p.code = 'enterprise' THEN 1
    ELSE 0
  END
FROM packages p
CROSS JOIN (
  SELECT 'basic_stats' AS feature_key, 'Statistik Dasar' AS feature_label
  UNION ALL SELECT 'custom_brand', 'Halaman Brand Khusus (/kost/slug)'
  UNION ALL SELECT 'visitor_stats', 'Statistik Pengunjung & Klik WhatsApp'
  UNION ALL SELECT 'lead_management', 'Pengelolaan Calon Penyewa'
  UNION ALL SELECT 'advanced_analytics', 'Statistik Lanjutan & Tren Konversi'
  UNION ALL SELECT 'multi_property', 'Pengelolaan Banyak Properti'
  UNION ALL SELECT 'priority_listing', 'Prioritas Tampil di Marketplace'
) f;

-- 3. Seed Facilities
INSERT INTO facilities (id, name, slug, icon_name, category)
VALUES
  (UUID(), 'WiFi Cepat', 'wifi', 'Wifi', 'property'),
  (UUID(), 'AC', 'ac', 'Wind', 'room'),
  (UUID(), 'Kamar Mandi Dalam', 'kamar-mandi-dalam', 'Bath', 'bathroom'),
  (UUID(), 'Parkir Motor', 'parkir-motor', 'Bike', 'parking'),
  (UUID(), 'Parkir Mobil', 'parkir-mobil', 'Car', 'parking'),
  (UUID(), 'Kasur & Bantal', 'kasur', 'BedDouble', 'room'),
  (UUID(), 'Lemari Pakaian', 'lemari', 'Archive', 'room'),
  (UUID(), 'Meja Belajar', 'meja-belajar', 'LampDesk', 'room'),
  (UUID(), 'Dapur Bersama', 'dapur', 'Utensils', 'property'),
  (UUID(), 'CCTV 24 Jam', 'cctv', 'ShieldCheck', 'property'),
  (UUID(), 'Laundry', 'laundry', 'Shirt', 'property'),
  (UUID(), 'Akses 24 Jam', 'akses-24-jam', 'KeyRound', 'property'),
  (UUID(), 'Air Panas', 'water-heater', 'Flame', 'bathroom'),
  (UUID(), 'TV', 'tv', 'Tv', 'room')
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- 4. Default Platform Settings (QRIS & Info)
INSERT INTO platform_settings (id, setting_key, setting_value)
VALUES
  (
    UUID(),
    'qris_config',
    JSON_OBJECT(
      'merchant_name', 'KostKita Indonesia SaaS',
      'merchant_id', 'ID102003004005',
      'qris_image_url', '',
      'instructions', '1. Scan kode QRIS di atas menggunakan aplikasi e-wallet atau mobile banking Anda.\n2. Pastikan nominal transfer sesuai persis dengan Total Pembayaran pada invoice.\n3. Simpan bukti transfer berhasil.\n4. Unggah bukti pembayaran pada form di bawah untuk diverifikasi Admin.'
    )
  ),
  (
    UUID(),
    'platform_info',
    JSON_OBJECT(
      'brand_name', 'KostKita',
      'tagline', 'Temukan Kos yang Cocok untuk Kamu.',
      'support_whatsapp', '6281234567890',
      'support_email', 'support@kostkita.id'
    )
  )
ON DUPLICATE KEY UPDATE setting_key = VALUES(setting_key);
