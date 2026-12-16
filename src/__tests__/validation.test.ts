import { describe, it, expect } from "vitest";
import {
  brandUpdateSchema,
  createPaymentSchema,
  roomSchema,
  verifyPaymentSchema,
} from "@/lib/validation/schemas";

describe("Validation Schemas", () => {
  it("validates brand update slug and hex color", () => {
    const valid = brandUpdateSchema.safeParse({
      brand_name: "Kost Melati",
      slug: "kost-melati",
      primary_color: "#0F172A",
      whatsapp_number: "08123456789",
    });
    expect(valid.success).toBe(true);

    const badSlug = brandUpdateSchema.safeParse({
      brand_name: "Kost Melati",
      slug: "Kost Melati!",
      primary_color: "red",
      whatsapp_number: "08123456789",
    });
    expect(badSlug.success).toBe(false);
  });

  it("rejects room price below minimum", () => {
    const res = roomSchema.safeParse({
      property_id: "11111111-1111-1111-1111-111111111111",
      name: "Kamar 01",
      room_type: "Standard",
      monthly_price: 1000,
      size_sqm: "3x4 m",
      bathroom_type: "dalam",
    });
    expect(res.success).toBe(false);
  });

  it("requires valid UUID & billing cycle for QRIS payment creation", () => {
    const res = createPaymentSchema.safeParse({
      package_id: "550e8400-e29b-41d4-a716-446655440000",
      billing_cycle: "monthly",
    });
    expect(res.success).toBe(true);
  });

  it("validates admin verification decision enum", () => {
    const res = verifyPaymentSchema.safeParse({
      payment_id: "550e8400-e29b-41d4-a716-446655440000",
      decision: "approved",
      reason: "Sesuai mutasi",
    });
    expect(res.success).toBe(true);
  });
});
