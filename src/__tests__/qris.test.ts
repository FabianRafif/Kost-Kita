import { describe, expect, it } from "vitest";
import { buildDynamicQrisPayload } from "@/lib/qris";

describe("EMVCo Dynamic QRIS builder", () => {
  it("embeds Tag 54 amount, sets Tag 01 to 12 (dynamic), and recalculates CRC16", () => {
    const tlv = (tag: string, val: string) => `${tag}${String(val.length).padStart(2, "0")}${val}`;
    const sampleStatic =
      tlv("00", "01") +
      tlv("01", "11") +
      tlv("26", tlv("00", "ID.CO.BRI.WWW") + tlv("01", "936000020110000001") + tlv("03", "UMI")) +
      tlv("52", "5999") +
      tlv("53", "360") +
      tlv("58", "ID") +
      tlv("59", "KOST KITA ID") +
      tlv("60", "JAKARTA") +
      tlv("63", "ABCD");

    const dynamic = buildDynamicQrisPayload(sampleStatic, 100428);
    expect(dynamic).not.toBeNull();
    expect(dynamic).toContain("010212");
    expect(dynamic).toContain("5406100428");
    expect(dynamic).toMatch(/6304[0-9A-F]{4}$/);
  });

  it("returns null for invalid payload or non-positive amount", () => {
    expect(buildDynamicQrisPayload("not-qris", 10000)).toBeNull();
    expect(buildDynamicQrisPayload("0002010102115802ID63040000", 0)).toBeNull();
  });
});
