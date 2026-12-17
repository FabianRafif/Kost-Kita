-- ============================================================================
-- KostKita SaaS: Room Bookings, Active Tenants, Reports & Super Admin Audit
-- ============================================================================

USE kostkita_saas;

-- 1. Room Bookings (Pengajuan Sewa Langsung oleh User)
CREATE TABLE IF NOT EXISTS room_bookings (
  id CHAR(36) PRIMARY KEY,
  property_id CHAR(36) NOT NULL,
  room_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  user_id CHAR(36) NULL,
  applicant_name VARCHAR(150) NOT NULL,
  applicant_whatsapp VARCHAR(30) NOT NULL,
  start_date DATE NOT NULL,
  duration_type ENUM('bulanan', 'tahunan') NOT NULL DEFAULT 'bulanan',
  duration_count INT NOT NULL DEFAULT 1,
  notes TEXT NULL,
  status ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_bookings_owner (owner_id, status, start_date),
  KEY idx_bookings_user (user_id, created_at),
  CONSTRAINT fk_bookings_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  CONSTRAINT fk_bookings_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  CONSTRAINT fk_bookings_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 2. Active Tenants & Rental Contracts (Penghuni Aktif & Kontrak Sewa)
CREATE TABLE IF NOT EXISTS active_tenants (
  id CHAR(36) PRIMARY KEY,
  owner_id CHAR(36) NOT NULL,
  property_id CHAR(36) NOT NULL,
  room_id CHAR(36) NOT NULL,
  tenant_name VARCHAR(150) NOT NULL,
  tenant_whatsapp VARCHAR(30) NOT NULL DEFAULT '',
  check_in_date DATE NOT NULL,
  next_due_date DATE NULL,
  emergency_contact VARCHAR(150) NOT NULL DEFAULT '',
  ktp_image_url TEXT NULL,
  monthly_rent BIGINT NOT NULL DEFAULT 0,
  status ENUM('active', 'ended') NOT NULL DEFAULT 'active',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_tenants_owner (owner_id, status),
  KEY idx_tenants_room (room_id, status),
  CONSTRAINT fk_tenants_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
  CONSTRAINT fk_tenants_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  CONSTRAINT fk_tenants_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Property Reports (Laporan / Pengaduan Kos oleh User)
CREATE TABLE IF NOT EXISTS property_reports (
  id CHAR(36) PRIMARY KEY,
  property_id CHAR(36) NOT NULL,
  reporter_user_id CHAR(36) NULL,
  reporter_name VARCHAR(150) NOT NULL DEFAULT '',
  reporter_contact VARCHAR(100) NOT NULL DEFAULT '',
  reason VARCHAR(150) NOT NULL,
  details TEXT NULL,
  status ENUM('open', 'resolved', 'dismissed') NOT NULL DEFAULT 'open',
  admin_notes TEXT NULL,
  resolved_by CHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_reports_status (status, created_at),
  CONSTRAINT fk_reports_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
) ENGINE=InnoDB;
