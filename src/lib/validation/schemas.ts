import { z } from "zod";

export const registerSchema = z.object({
  fullName: z.string().min(2, "Nama lengkap minimal 2 karakter").max(100),
  email: z.string().email("Email tidak valid"),
  password: z.string().min(8, "Password minimal 8 karakter"),
  role: z.enum(["public", "mitra"]).default("public"),
  businessName: z.string().max(120).optional(),
  whatsappNumber: z.string().max(25).optional(),
  city: z.string().max(80).optional(),
});

export const loginSchema = z.object({
  email: z.string().email("Email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const brandUpdateSchema = z.object({
  brand_name: z.string().min(2, "Nama brand minimal 2 karakter").max(80),
  slug: z
    .string()
    .min(3, "Slug minimal 3 karakter")
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug hanya boleh huruf kecil, angka, dan tanda hubung"),
  tagline: z.string().max(140).optional().default(""),
  description: z.string().max(2000).optional().default(""),
  primary_color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Format warna harus hex #RRGGBB")
    .default("#18181B"),
  whatsapp_number: z.string().min(8, "Nomor WhatsApp tidak valid").max(25),
  instagram_url: z.string().max(255).optional().default(""),
  tiktok_url: z.string().max(255).optional().default(""),
  address: z.string().max(255).optional().default(""),
  city: z.string().max(80).optional().default(""),
  logo_url: z.string().optional().default(""),
  cover_url: z.string().optional().default(""),
});

export const propertySchema = z.object({
  title: z.string().min(3, "Nama kos minimal 3 karakter").max(120),
  kost_type: z.enum(["putra", "putri", "campur", "eksklusif"]),
  category_tags: z.array(z.string()).default([]),
  description: z.string().min(10, "Deskripsi minimal 10 karakter").max(4000),
  rules: z.string().max(2000).optional().default(""),
  address: z.string().min(5, "Alamat lengkap wajib diisi").max(300),
  district: z.string().min(2, "Kecamatan wajib diisi").max(80),
  city: z.string().min(2, "Kota wajib diisi").max(80),
  province: z.string().max(80).optional().default(""),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  video_url: z.string().max(500).nullable().optional(),
  payment_scheme: z.enum(["bulanan", "tahunan", "keduanya"]).default("bulanan"),
  facility_ids: z.array(z.string().uuid()).default([]),
  is_published: z.boolean().default(true),
});

export const roomSchema = z.object({
  property_id: z.string().uuid("Properti tidak valid"),
  name: z.string().min(2, "Nama kamar minimal 2 karakter").max(80),
  room_type: z.string().min(2, "Tipe kamar wajib diisi").max(60),
  monthly_price: z.coerce.number().int().min(50000, "Harga bulanan minimal Rp50.000"),
  yearly_price: z.coerce.number().int().min(0).nullable().optional(),
  size_sqm: z.string().min(2, "Ukuran kamar wajib diisi").max(30),
  bathroom_type: z.enum(["dalam", "luar"]),
  is_available: z.boolean().default(true),
  description: z.string().max(2000).optional().default(""),
  facility_ids: z.array(z.string().uuid()).default([]),
});

export const createPaymentSchema = z.object({
  package_id: z.string().uuid("Paket tidak valid"),
  billing_cycle: z.enum(["monthly", "yearly"]),
});

export const submitProofSchema = z.object({
  payment_id: z.string().uuid(),
  proof_url: z.string().min(5, "Bukti pembayaran wajib diunggah"),
  payment_notes: z.string().max(500).optional().default(""),
});

export const verifyPaymentSchema = z.object({
  payment_id: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().max(500).optional().default(""),
});

export const inquirySchema = z.object({
  property_id: z.string().uuid(),
  room_id: z.string().uuid().nullable().optional(),
  sender_name: z.string().min(2, "Nama minimal 2 karakter").max(100),
  sender_whatsapp: z.string().min(8, "Nomor WhatsApp minimal 8 digit").max(25),
  message: z.string().max(1000).optional().default(""),
});

export const packageUpdateSchema = z.object({
  name: z.string().min(2).max(60),
  description: z.string().max(300).optional().default(""),
  max_rooms: z.coerce.number().int().min(1),
  max_properties: z.coerce.number().int().min(1),
  storage_limit_mb: z.coerce.number().int().min(100),
  monthly_price: z.coerce.number().int().min(0),
  yearly_price: z.coerce.number().int().min(0),
  is_active: z.boolean(),
});
