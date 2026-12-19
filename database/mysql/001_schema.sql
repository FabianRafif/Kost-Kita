-- ============================================================================
-- KostKita SaaS: Laragon MySQL 8.0 Schema, Triggers & Quota Enforcement
-- ============================================================================

CREATE DATABASE IF NOT EXISTS kostkita_saas
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kostkita_saas;

-- ----------------------------------------------------------------------------
-- 1. USERS, PROFILES & USER ROLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS profiles (
  id CHAR(36) PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL DEFAULT '',
  email VARCHAR(191) NOT NULL DEFAULT '',
  phone VARCHAR(30) DEFAULT '',
  avatar_url TEXT,
  city VARCHAR(100) DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profiles_user FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_roles (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL UNIQUE,
  role ENUM('public', 'mitra', 'mitra_admin', 'super_admin') NOT NULL DEFAULT 'public',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_user_roles_profile FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. OWNERS (MITRA)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS owners (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL UNIQUE,
  business_name VARCHAR(150) NOT NULL,
  whatsapp_number VARCHAR(30) NOT NULL DEFAULT '',
  address VARCHAR(255) NOT NULL DEFAULT '',
  city VARCHAR(100) NOT NULL DEFAULT '',
  status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  suspended_reason TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_owners_profile FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. PACKAGES & PACKAGE FEATURES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS packages (
  id CHAR(36) PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  max_rooms INT NOT NULL,
  max_properties INT NOT NULL DEFAULT 1,
  storage_limit_mb INT NOT NULL DEFAULT 500,
  monthly_price BIGINT NOT NULL,
  yearly_price BIGINT NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS package_features (
  id CHAR(36) PRIMARY KEY,
  package_id CHAR(36) NOT NULL,
  feature_key VARCHAR(80) NOT NULL,
  feature_label VARCHAR(150) NOT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_package_feature (package_id, feature_key),
  CONSTRAINT fk_pkg_features_package FOREIGN KEY (package_id) REFERENCES packages(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. SUBSCRIPTIONS & SUBSCRIPTION HISTORY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subscriptions (
  id CHAR(36) PRIMARY KEY,
  owner_id CHAR(36) NOT NULL,
  package_id CHAR(36) NOT NULL,
  billing_cycle ENUM('monthly', 'yearly') NOT NULL DEFAULT 'monthly',
  start_date DATETIME NULL,
  end_date DATETIME NULL,
  subscription_status ENUM('pending', 'active', 'expired', 'cancelled') NOT NULL DEFAULT 'pending',
  payment_status ENUM('pending_payment', 'waiting_verification', 'approved', 'rejected', 'expired') NOT NULL DEFAULT 'pending_payment',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_sub_owner_status (owner_id, subscription_status, end_date),
  CONSTRAINT fk_sub_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_package FOREIGN KEY (package_id) REFERENCES packages(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS subscription_history (
  id CHAR(36) PRIMARY KEY,
  subscription_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  previous_package_id CHAR(36) NULL,
  new_package_id CHAR(36) NOT NULL,
  action VARCHAR(60) NOT NULL,
  notes TEXT,
  created_by CHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sub_hist_sub FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_hist_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_hist_prev_pkg FOREIGN KEY (previous_package_id) REFERENCES packages(id),
  CONSTRAINT fk_sub_hist_new_pkg FOREIGN KEY (new_package_id) REFERENCES packages(id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. PAYMENTS & PAYMENT VERIFICATIONS (QRIS MANUAL)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id CHAR(36) PRIMARY KEY,
  owner_id CHAR(36) NOT NULL,
  subscription_id CHAR(36) NULL,
  package_id CHAR(36) NOT NULL,
  billing_cycle ENUM('monthly', 'yearly') NOT NULL DEFAULT 'monthly',
  invoice_number VARCHAR(64) NOT NULL UNIQUE,
  amount BIGINT NOT NULL,
  payment_method VARCHAR(50) NOT NULL DEFAULT 'qris_manual',
  proof_url TEXT,
  payment_notes TEXT,
  status ENUM('pending_payment', 'waiting_verification', 'approved', 'rejected', 'expired') NOT NULL DEFAULT 'pending_payment',
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_payments_status_created (status, created_at),
  KEY idx_payments_owner (owner_id),
  CONSTRAINT fk_payments_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE,
  CONSTRAINT fk_payments_sub FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE SET NULL,
  CONSTRAINT fk_payments_pkg FOREIGN KEY (package_id) REFERENCES packages(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_verifications (
  id CHAR(36) PRIMARY KEY,
  payment_id CHAR(36) NOT NULL,
  verified_by CHAR(36) NOT NULL,
  decision ENUM('approved', 'rejected') NOT NULL,
  reason TEXT,
  verified_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pv_payment FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE CASCADE,
  CONSTRAINT fk_pv_admin FOREIGN KEY (verified_by) REFERENCES profiles(id)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. PROPERTY BRANDS & PROPERTIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS property_brands (
  id CHAR(36) PRIMARY KEY,
  owner_id CHAR(36) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  brand_name VARCHAR(150) NOT NULL,
  tagline VARCHAR(200) DEFAULT '',
  description TEXT,
  logo_url TEXT,
  cover_url TEXT,
  primary_color VARCHAR(20) NOT NULL DEFAULT '#18181B',
  whatsapp_number VARCHAR(30) DEFAULT '',
  instagram_url VARCHAR(255) DEFAULT '',
  tiktok_url VARCHAR(255) DEFAULT '',
  address VARCHAR(255) DEFAULT '',
  city VARCHAR(100) DEFAULT '',
  is_published TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_brand_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS properties (
  id CHAR(36) PRIMARY KEY,
  owner_id CHAR(36) NOT NULL,
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(180) NOT NULL UNIQUE,
  kost_type ENUM('putra', 'putri', 'campur', 'eksklusif') NOT NULL DEFAULT 'campur',
  category_tags JSON NOT NULL,
  description TEXT NOT NULL,
  rules TEXT,
  address VARCHAR(300) NOT NULL,
  district VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  province VARCHAR(100) DEFAULT '',
  latitude DOUBLE NULL,
  longitude DOUBLE NULL,
  payment_scheme ENUM('bulanan', 'tahunan', 'keduanya') NOT NULL DEFAULT 'bulanan',
  min_price BIGINT NOT NULL DEFAULT 0,
  total_rooms INT NOT NULL DEFAULT 0,
  available_rooms INT NOT NULL DEFAULT 0,
  avg_rating DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  review_count INT NOT NULL DEFAULT 0,
  view_count INT NOT NULL DEFAULT 0,
  whatsapp_clicks INT NOT NULL DEFAULT 0,
  is_published TINYINT(1) NOT NULL DEFAULT 0,
  deleted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_prop_marketplace (is_published, deleted_at, city, kost_type, min_price),
  KEY idx_prop_owner (owner_id, deleted_at),
  CONSTRAINT fk_prop_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. ROOMS, ROOM IMAGES & PROPERTY IMAGES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rooms (
  id CHAR(36) PRIMARY KEY,
  property_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  name VARCHAR(120) NOT NULL,
  room_type VARCHAR(80) NOT NULL DEFAULT 'Standard',
  monthly_price BIGINT NOT NULL,
  yearly_price BIGINT NULL,
  size_sqm VARCHAR(40) DEFAULT '3x4 m',
  bathroom_type ENUM('dalam', 'luar') NOT NULL DEFAULT 'dalam',
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  description TEXT,
  deleted_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_rooms_owner_active (owner_id, deleted_at),
  KEY idx_rooms_prop_active (property_id, deleted_at, is_available),
  CONSTRAINT fk_rooms_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  CONSTRAINT fk_rooms_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS room_images (
  id CHAR(36) PRIMARY KEY,
  room_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  image_url TEXT NOT NULL,
  storage_path VARCHAR(255) NOT NULL DEFAULT '',
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_room_images_sort (room_id, sort_order),
  CONSTRAINT fk_ri_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  CONSTRAINT fk_ri_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS property_images (
  id CHAR(36) PRIMARY KEY,
  property_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  image_url TEXT NOT NULL,
  storage_path VARCHAR(255) NOT NULL DEFAULT '',
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_prop_images_sort (property_id, sort_order),
  CONSTRAINT fk_pi_prop FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  CONSTRAINT fk_pi_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. FACILITIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS facilities (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  icon_name VARCHAR(60) NOT NULL DEFAULT 'Check',
  category ENUM('property', 'room', 'bathroom', 'parking', 'general') NOT NULL DEFAULT 'general',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS property_facilities (
  id CHAR(36) PRIMARY KEY,
  property_id CHAR(36) NOT NULL,
  facility_id CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_prop_fac (property_id, facility_id),
  CONSTRAINT fk_pf_prop FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  CONSTRAINT fk_pf_fac FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS room_facilities (
  id CHAR(36) PRIMARY KEY,
  room_id CHAR(36) NOT NULL,
  facility_id CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_room_fac (room_id, facility_id),
  CONSTRAINT fk_rf_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  CONSTRAINT fk_rf_fac FOREIGN KEY (facility_id) REFERENCES facilities(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 9. FAVORITES, REVIEWS, INQUIRIES, NOTIFICATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS favorites (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  property_id CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_fav_user_prop (user_id, property_id),
  CONSTRAINT fk_fav_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE,
  CONSTRAINT fk_fav_prop FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reviews (
  id CHAR(36) PRIMARY KEY,
  property_id CHAR(36) NOT NULL,
  user_id CHAR(36) NOT NULL,
  rating TINYINT NOT NULL,
  comment TEXT NOT NULL,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_rev_prop_user (property_id, user_id),
  CONSTRAINT fk_rev_prop FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  CONSTRAINT fk_rev_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiries (
  id CHAR(36) PRIMARY KEY,
  property_id CHAR(36) NOT NULL,
  room_id CHAR(36) NULL,
  owner_id CHAR(36) NOT NULL,
  user_id CHAR(36) NULL,
  sender_name VARCHAR(120) NOT NULL,
  sender_whatsapp VARCHAR(30) NOT NULL,
  message TEXT,
  status ENUM('new', 'contacted', 'survey', 'closed') NOT NULL DEFAULT 'new',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_inq_owner (owner_id, created_at),
  CONSTRAINT fk_inq_prop FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  CONSTRAINT fk_inq_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE SET NULL,
  CONSTRAINT fk_inq_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  title VARCHAR(180) NOT NULL,
  body TEXT NOT NULL,
  type VARCHAR(60) NOT NULL DEFAULT 'info',
  link VARCHAR(255) DEFAULT '',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_notif_user (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 10. PLATFORM SETTINGS, AUDIT LOGS & BANNERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS platform_settings (
  id CHAR(36) PRIMARY KEY,
  setting_key VARCHAR(100) NOT NULL UNIQUE,
  setting_value JSON NOT NULL,
  updated_by CHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_logs (
  id CHAR(36) PRIMARY KEY,
  actor_id CHAR(36) NULL,
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(80) NOT NULL,
  metadata JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS banners (
  id CHAR(36) PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  subtitle VARCHAR(255) DEFAULT '',
  image_url TEXT NOT NULL,
  link_url VARCHAR(255) DEFAULT '',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- TRIGGERS: STRICT QUOTA ENFORCEMENT & AGGREGATE SYNC
-- ----------------------------------------------------------------------------
DELIMITER $$

DROP TRIGGER IF EXISTS trg_enforce_room_quota$$
CREATE TRIGGER trg_enforce_room_quota
BEFORE INSERT ON rooms
FOR EACH ROW
BEGIN
  DECLARE v_max_rooms INT DEFAULT NULL;
  DECLARE v_current_rooms INT DEFAULT 0;
  DECLARE v_prop_owner CHAR(36) DEFAULT NULL;
  DECLARE v_msg VARCHAR(255);

  IF NEW.deleted_at IS NULL THEN
    SELECT owner_id INTO v_prop_owner
    FROM properties
    WHERE id = NEW.property_id AND deleted_at IS NULL
    LIMIT 1;

    IF v_prop_owner IS NULL OR v_prop_owner <> NEW.owner_id THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'FORBIDDEN: Properti tidak ditemukan atau bukan milik akun ini.';
    END IF;

    SELECT p.max_rooms INTO v_max_rooms
    FROM subscriptions s
    JOIN packages p ON p.id = s.package_id
    WHERE s.owner_id = NEW.owner_id
      AND s.subscription_status = 'active'
      AND (s.end_date IS NULL OR s.end_date > NOW())
    LIMIT 1;

    IF v_max_rooms IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'SUBSCRIPTION_REQUIRED: Langganan aktif diperlukan untuk menambahkan kamar.';
    END IF;

    SELECT COUNT(*) INTO v_current_rooms
    FROM rooms
    WHERE owner_id = NEW.owner_id AND deleted_at IS NULL;

    IF v_current_rooms >= v_max_rooms THEN
      SET v_msg = CONCAT('Kuota kamar kamu sudah mencapai batas maksimal ', v_max_rooms, ' kamar. Upgrade paket untuk menambahkan kamar lainnya.');
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
    END IF;
  END IF;
END$$

DROP TRIGGER IF EXISTS trg_enforce_property_quota$$
CREATE TRIGGER trg_enforce_property_quota
BEFORE INSERT ON properties
FOR EACH ROW
BEGIN
  DECLARE v_max_props INT DEFAULT NULL;
  DECLARE v_current_props INT DEFAULT 0;
  DECLARE v_msg VARCHAR(255);

  IF NEW.deleted_at IS NULL THEN
    SELECT p.max_properties INTO v_max_props
    FROM subscriptions s
    JOIN packages p ON p.id = s.package_id
    WHERE s.owner_id = NEW.owner_id
      AND s.subscription_status = 'active'
      AND (s.end_date IS NULL OR s.end_date > NOW())
    LIMIT 1;

    IF v_max_props IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'SUBSCRIPTION_REQUIRED: Langganan aktif diperlukan untuk menambahkan properti.';
    END IF;

    SELECT COUNT(*) INTO v_current_props
    FROM properties
    WHERE owner_id = NEW.owner_id AND deleted_at IS NULL;

    IF v_current_props >= v_max_props THEN
      SET v_msg = CONCAT('Kuota properti kamu sudah mencapai batas maksimal ', v_max_props, ' properti. Upgrade paket untuk menambah properti.');
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = v_msg;
    END IF;
  END IF;
END$$

DROP TRIGGER IF EXISTS trg_sync_property_rooms_ins$$
CREATE TRIGGER trg_sync_property_rooms_ins
AFTER INSERT ON rooms
FOR EACH ROW
BEGIN
  UPDATE properties SET
    total_rooms = (SELECT COUNT(*) FROM rooms WHERE property_id = NEW.property_id AND deleted_at IS NULL),
    available_rooms = (SELECT COUNT(*) FROM rooms WHERE property_id = NEW.property_id AND deleted_at IS NULL AND is_available = 1),
    min_price = COALESCE((SELECT MIN(monthly_price) FROM rooms WHERE property_id = NEW.property_id AND deleted_at IS NULL), 0)
  WHERE id = NEW.property_id;
END$$

DROP TRIGGER IF EXISTS trg_sync_property_rooms_upd$$
CREATE TRIGGER trg_sync_property_rooms_upd
AFTER UPDATE ON rooms
FOR EACH ROW
BEGIN
  UPDATE properties SET
    total_rooms = (SELECT COUNT(*) FROM rooms WHERE property_id = NEW.property_id AND deleted_at IS NULL),
    available_rooms = (SELECT COUNT(*) FROM rooms WHERE property_id = NEW.property_id AND deleted_at IS NULL AND is_available = 1),
    min_price = COALESCE((SELECT MIN(monthly_price) FROM rooms WHERE property_id = NEW.property_id AND deleted_at IS NULL), 0)
  WHERE id = NEW.property_id;
END$$

DROP TRIGGER IF EXISTS trg_sync_property_rooms_del$$
CREATE TRIGGER trg_sync_property_rooms_del
AFTER DELETE ON rooms
FOR EACH ROW
BEGIN
  UPDATE properties SET
    total_rooms = (SELECT COUNT(*) FROM rooms WHERE property_id = OLD.property_id AND deleted_at IS NULL),
    available_rooms = (SELECT COUNT(*) FROM rooms WHERE property_id = OLD.property_id AND deleted_at IS NULL AND is_available = 1),
    min_price = COALESCE((SELECT MIN(monthly_price) FROM rooms WHERE property_id = OLD.property_id AND deleted_at IS NULL), 0)
  WHERE id = OLD.property_id;
END$$

DELIMITER ;
