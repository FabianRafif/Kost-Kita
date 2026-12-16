import { describe, it, expect } from "vitest";
import {
  checkRoomQuota,
  checkPropertyQuota,
  computeInvoiceAmount,
  generateInvoiceNumber,
  hasFeatureEntitlement,
  isSubscriptionActive,
} from "@/lib/domain/subscription";

describe("Subscription & Room Quota Domain Logic", () => {
  it("allows creating rooms up to Business quota (30) and blocks room 31 with exact message", () => {
    // Rooms 1, 15, 29, 30 allowed
    expect(checkRoomQuota(0, 30).allowed).toBe(true);
    expect(checkRoomQuota(14, 30).allowed).toBe(true);
    expect(checkRoomQuota(28, 30).allowed).toBe(true);
    expect(checkRoomQuota(29, 30).allowed).toBe(true);
    expect(checkRoomQuota(29, 30).remaining).toBe(1);

    // Room 31 (when currentCount === 30) blocked
    const blocked = checkRoomQuota(30, 30);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.message).toBe(
      "Kuota kamar kamu sudah mencapai batas maksimal 30 kamar. Upgrade paket untuk menambahkan kamar lainnya."
    );
  });

  it("blocks room creation when no active subscription", () => {
    const res = checkRoomQuota(0, 0);
    expect(res.allowed).toBe(false);
    expect(res.message).toContain("Langganan aktif diperlukan");
  });

  it("enforces property quota per package", () => {
    expect(checkPropertyQuota(0, 1).allowed).toBe(true);
    expect(checkPropertyQuota(1, 1).allowed).toBe(false);
  });

  it("validates subscription active and expiration dates", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    expect(
      isSubscriptionActive(
        { subscription_status: "active", end_date: "2026-06-15T00:00:00Z" },
        now
      )
    ).toBe(true);
    expect(
      isSubscriptionActive(
        { subscription_status: "active", end_date: "2026-05-30T00:00:00Z" },
        now
      )
    ).toBe(false);
    expect(
      isSubscriptionActive(
        { subscription_status: "expired", end_date: "2026-06-15T00:00:00Z" },
        now
      )
    ).toBe(false);
  });

  it("checks package feature entitlements accurately", () => {
    const starterFeatures = [
      { id: "1", package_id: "p1", feature_key: "basic_stats", feature_label: "Statistik Dasar", is_enabled: true },
      { id: "2", package_id: "p1", feature_key: "advanced_analytics", feature_label: "Statistik Lanjutan", is_enabled: false },
    ];
    expect(hasFeatureEntitlement(starterFeatures, "basic_stats")).toBe(true);
    expect(hasFeatureEntitlement(starterFeatures, "advanced_analytics")).toBe(false);
    expect(hasFeatureEntitlement(starterFeatures, "unknown")).toBe(false);
  });

  it("computes invoice amount from authoritative package pricing", () => {
    const pkg = { monthly_price: 149000, yearly_price: 1490000 };
    expect(computeInvoiceAmount(pkg, "monthly")).toBe(149000);
    expect(computeInvoiceAmount(pkg, "yearly")).toBe(1490000);
  });

  it("generates unique formatted invoice numbers", () => {
    const inv = generateInvoiceNumber(new Date("2026-12-15T00:00:00Z"));
    expect(inv).toMatch(/^INV-KK-20261215-[A-Z0-9]{5}$/);
  });
});
