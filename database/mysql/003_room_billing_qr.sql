-- ============================================================================
-- KostKita SaaS: Owner Bank Account, Room QR Token & Room Billing (Tagihan)
-- ============================================================================

USE kostkita_saas;

-- 1. Add bank account columns on owners (for direct tenant-to-owner payments)
ALTER TABLE owners
  ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100) NOT NULL DEFAULT '' AFTER city,
  ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(80) NOT NULL DEFAULT '' AFTER bank_name,
  ADD COLUMN IF NOT EXISTS bank_account_holder VARCHAR(150) NOT NULL DEFAULT '' AFTER bank_account_number;

-- 2. Add unique qr_token per room so every room has a distinct QR code
ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS qr_token VARCHAR(64) NULL UNIQUE AFTER description;

-- 3. Backfill qr_token for existing rooms that don't have one yet
UPDATE rooms
SET qr_token = REPLACE(UUID(), '-', '')
WHERE qr_token IS NULL OR qr_token = '';

-- 4. Room bills table (tagihan per kamar)
CREATE TABLE IF NOT EXISTS room_bills (
  id CHAR(36) PRIMARY KEY,
  room_id CHAR(36) NOT NULL,
  owner_id CHAR(36) NOT NULL,
  tenant_name VARCHAR(150) NOT NULL DEFAULT '',
  tenant_whatsapp VARCHAR(30) NOT NULL DEFAULT '',
  billing_period VARCHAR(60) NOT NULL,
  amount BIGINT NOT NULL,
  due_date DATE NULL,
  status ENUM('unpaid', 'waiting_confirmation', 'paid') NOT NULL DEFAULT 'unpaid',
  proof_url TEXT NULL,
  payment_notes TEXT NULL,
  paid_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_room_bills_room (room_id, created_at),
  KEY idx_room_bills_owner (owner_id, status),
  CONSTRAINT fk_room_bills_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  CONSTRAINT fk_room_bills_owner FOREIGN KEY (owner_id) REFERENCES owners(id) ON DELETE CASCADE
) ENGINE=InnoDB;
