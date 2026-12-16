import type { BillingCycle, Package, PackageFeature, Subscription } from "@/types/database";

export interface QuotaCheckResult {
  allowed: boolean;
  currentCount: number;
  maxLimit: number;
  remaining: number;
  message?: string;
}

export function isSubscriptionActive(
  sub: Pick<Subscription, "subscription_status" | "end_date"> | null | undefined,
  now: Date = new Date()
): boolean {
  if (!sub) return false;
  if (sub.subscription_status !== "active") return false;
  if (!sub.end_date) return true;
  return new Date(sub.end_date).getTime() > now.getTime();
}

export function getDaysRemaining(
  endDate: string | null | undefined,
  now: Date = new Date()
): number {
  if (!endDate) return 0;
  const diffMs = new Date(endDate).getTime() - now.getTime();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export function checkRoomQuota(
  currentRoomCount: number,
  maxRooms: number | null | undefined
): QuotaCheckResult {
  const limit = Number(maxRooms ?? 0);
  if (limit <= 0) {
    return {
      allowed: false,
      currentCount: currentRoomCount,
      maxLimit: 0,
      remaining: 0,
      message: "Langganan aktif diperlukan untuk menambahkan kamar.",
    };
  }

  const remaining = Math.max(0, limit - currentRoomCount);
  if (currentRoomCount >= limit) {
    return {
      allowed: false,
      currentCount: currentRoomCount,
      maxLimit: limit,
      remaining: 0,
      message: `Kuota kamar kamu sudah mencapai batas maksimal ${limit} kamar. Upgrade paket untuk menambahkan kamar lainnya.`,
    };
  }

  return {
    allowed: true,
    currentCount: currentRoomCount,
    maxLimit: limit,
    remaining,
  };
}

export function checkPropertyQuota(
  currentPropertyCount: number,
  maxProperties: number | null | undefined
): QuotaCheckResult {
  const limit = Number(maxProperties ?? 0);
  if (limit <= 0) {
    return {
      allowed: false,
      currentCount: currentPropertyCount,
      maxLimit: 0,
      remaining: 0,
      message: "Langganan aktif diperlukan untuk menambahkan properti.",
    };
  }

  const remaining = Math.max(0, limit - currentPropertyCount);
  if (currentPropertyCount >= limit) {
    return {
      allowed: false,
      currentCount: currentPropertyCount,
      maxLimit: limit,
      remaining: 0,
      message: `Kuota properti kamu sudah mencapai batas maksimal ${limit} properti. Upgrade paket untuk menambah properti lainnya.`,
    };
  }

  return {
    allowed: true,
    currentCount: currentPropertyCount,
    maxLimit: limit,
    remaining,
  };
}

export function hasFeatureEntitlement(
  features: PackageFeature[] | undefined | null,
  featureKey: string
): boolean {
  if (!features || features.length === 0) return false;
  const found = features.find((f) => f.feature_key === featureKey);
  return Boolean(found?.is_enabled);
}

export function computeInvoiceAmount(
  pkg: Pick<Package, "monthly_price" | "yearly_price">,
  cycle: BillingCycle
): number {
  return cycle === "yearly" ? Number(pkg.yearly_price) : Number(pkg.monthly_price);
}

export function generateInvoiceNumber(now: Date = new Date()): string {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `INV-KK-${yyyy}${mm}${dd}-${rand}`;
}
