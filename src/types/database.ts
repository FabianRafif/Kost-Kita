export type AppRole = "public" | "mitra" | "mitra_admin" | "super_admin";
export type OwnerStatus = "active" | "suspended";
export type BillingCycle = "monthly" | "yearly";
export type SubscriptionStatus = "pending" | "active" | "expired" | "cancelled";
export type PaymentStatus =
  | "pending_payment"
  | "waiting_verification"
  | "approved"
  | "rejected"
  | "expired";
export type KostType = "putra" | "putri" | "campur" | "eksklusif";
export type PaymentScheme = "bulanan" | "tahunan" | "keduanya";
export type BathroomType = "dalam" | "luar";
export type InquiryStatus = "new" | "contacted" | "survey" | "closed";
export type RoomBillStatus = "unpaid" | "waiting_confirmation" | "paid";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  city: string | null;
  created_at: string;
  updated_at: string;
}

export interface Owner {
  id: string;
  user_id: string;
  business_name: string;
  whatsapp_number: string;
  address: string;
  city: string;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_holder?: string;
  status: OwnerStatus;
  suspended_reason: string | null;
  created_at: string;
}

export interface PackageFeature {
  id: string;
  package_id: string;
  feature_key: string;
  feature_label: string;
  is_enabled: boolean;
}

export interface Package {
  id: string;
  code: string;
  name: string;
  description: string;
  max_rooms: number;
  max_properties: number;
  storage_limit_mb: number;
  monthly_price: number;
  yearly_price: number;
  is_active: boolean;
  sort_order: number;
  package_features?: PackageFeature[];
}

export interface Subscription {
  id: string;
  owner_id: string;
  package_id: string;
  billing_cycle: BillingCycle;
  start_date: string | null;
  end_date: string | null;
  subscription_status: SubscriptionStatus;
  payment_status: PaymentStatus;
  created_at: string;
  packages?: Package;
}

export interface Payment {
  id: string;
  owner_id: string;
  subscription_id: string | null;
  package_id: string;
  billing_cycle: BillingCycle;
  invoice_number: string;
  amount: number;
  payment_method: string;
  proof_url: string;
  payment_notes: string;
  status: PaymentStatus;
  expires_at: string;
  created_at: string;
  packages?: Package;
  owners?: Owner;
}

export interface PropertyBrand {
  id: string;
  owner_id: string;
  slug: string;
  brand_name: string;
  tagline: string;
  description: string;
  logo_url: string;
  cover_url: string;
  primary_color: string;
  whatsapp_number: string;
  instagram_url: string;
  tiktok_url: string;
  address: string;
  city: string;
  is_published: boolean;
}

export interface PropertyImage {
  id: string;
  property_id: string;
  owner_id: string;
  image_url: string;
  storage_path: string;
  file_size_bytes: number;
  is_primary: boolean;
  sort_order: number;
}

export interface RoomImage {
  id: string;
  room_id: string;
  owner_id: string;
  image_url: string;
  storage_path: string;
  file_size_bytes: number;
  is_primary: boolean;
  sort_order: number;
}

export interface Facility {
  id: string;
  name: string;
  slug: string;
  icon_name: string;
  category: string;
}

export interface Room {
  id: string;
  property_id: string;
  owner_id: string;
  name: string;
  room_type: string;
  monthly_price: number;
  yearly_price: number | null;
  size_sqm: string;
  bathroom_type: BathroomType;
  is_available: boolean;
  description: string;
  qr_token?: string | null;
  room_images?: RoomImage[];
  room_facilities?: { facilities: Facility }[];
}

export interface Property {
  id: string;
  owner_id: string;
  title: string;
  slug: string;
  kost_type: KostType;
  category_tags: string[];
  description: string;
  rules: string;
  address: string;
  district: string;
  city: string;
  province: string;
  latitude: number | null;
  longitude: number | null;
  payment_scheme: PaymentScheme;
  min_price: number;
  total_rooms: number;
  available_rooms: number;
  avg_rating: number;
  review_count: number;
  view_count: number;
  whatsapp_clicks: number;
  is_published: boolean;
  is_verified?: boolean;
  is_demo?: boolean;
  video_url?: string | null;
  created_at: string;
  property_images?: PropertyImage[];
  property_facilities?: { facilities: Facility }[];
  property_brands?: PropertyBrand;
  rooms?: Room[];
}

export interface QrisConfig {
  merchant_name: string;
  merchant_id: string;
  qris_image_url: string;
  qris_payload?: string;
  instructions: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export interface RoomBill {
  id: string;
  room_id: string;
  owner_id: string;
  tenant_name: string;
  tenant_whatsapp: string;
  billing_period: string;
  amount: number;
  due_date: string | null;
  status: RoomBillStatus;
  proof_url: string | null;
  payment_notes: string | null;
  paid_at: string | null;
  created_at: string;
}
