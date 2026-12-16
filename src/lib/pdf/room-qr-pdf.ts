import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import { formatRupiah } from "@/lib/utils";

export interface RoomQrPdfInput {
  businessName: string;
  propertyTitle: string;
  roomName: string;
  roomType: string;
  scanUrl: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
}

export async function downloadRoomQrPdf(input: RoomQrPdfInput) {
  const qrDataUrl = await QRCode.toDataURL(input.scanUrl, {
    width: 600,
    margin: 2,
    errorCorrectionLevel: "M",
  });

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a5" });
  const pageW = doc.internal.pageSize.getWidth();

  // Outer card border
  doc.setDrawColor(228, 228, 231);
  doc.setLineWidth(0.5);
  doc.roundedRect(10, 10, pageW - 20, 190, 4, 4);

  // Header bar
  doc.setFillColor(24, 24, 27);
  doc.roundedRect(10, 10, pageW - 20, 26, 4, 4, "F");
  doc.rect(10, 26, pageW - 20, 10, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(input.businessName || "KostKita", pageW / 2, 21, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(input.propertyTitle, pageW / 2, 29, { align: "center" });

  // Room title
  doc.setTextColor(24, 24, 27);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(input.roomName, pageW / 2, 48, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(113, 113, 122);
  doc.text(`Tipe: ${input.roomType} · Scan QR untuk Cek & Bayar Tagihan`, pageW / 2, 55, {
    align: "center",
  });

  // QR Image
  const qrSize = 72;
  doc.addImage(qrDataUrl, "PNG", (pageW - qrSize) / 2, 62, qrSize, qrSize);

  // Scan URL hint
  doc.setFontSize(7.5);
  doc.setTextColor(113, 113, 122);
  doc.text(input.scanUrl, pageW / 2, 141, { align: "center", maxWidth: pageW - 30 });

  // Owner bank box
  doc.setFillColor(244, 244, 245);
  doc.roundedRect(18, 150, pageW - 36, 36, 3, 3, "F");

  doc.setTextColor(24, 24, 27);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("Rekening Pembayaran Owner Kost", pageW / 2, 159, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (input.bankAccountNumber) {
    doc.text(
      `${input.bankName || "Bank"} - ${input.bankAccountNumber}`,
      pageW / 2,
      167,
      { align: "center" }
    );
    doc.text(`a.n. ${input.bankAccountHolder || input.businessName}`, pageW / 2, 174, {
      align: "center",
    });
  } else {
    doc.setTextColor(113, 113, 122);
    doc.text("Rekening owner belum diatur di Pengaturan Mitra.", pageW / 2, 169, {
      align: "center",
    });
  }

  const safeFile = `${input.propertyTitle}-${input.roomName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  doc.save(`qr-tagihan-${safeFile}.pdf`);
}

export interface RoomBillPdfInput {
  businessName: string;
  propertyTitle: string;
  roomName: string;
  tenantName: string;
  billingPeriod: string;
  amount: number;
  dueDate: string | null;
  status: "unpaid" | "waiting_confirmation" | "paid";
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  scanUrl?: string;
}

export async function downloadRoomBillPdf(input: RoomBillPdfInput) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a5" });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(24, 24, 27);
  doc.rect(0, 0, pageW, 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("TAGIHAN KAMAR KOST", 14, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`${input.businessName} · ${input.propertyTitle}`, 14, 20);

  const statusLabel =
    input.status === "paid"
      ? "LUNAS"
      : input.status === "waiting_confirmation"
      ? "MENUNGGU KONFIRMASI"
      : "BELUM BAYAR";

  doc.setTextColor(24, 24, 27);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Status: ${statusLabel}`, 14, 40);

  const rows: [string, string][] = [
    ["Kamar", input.roomName],
    ["Penghuni", input.tenantName || "-"],
    ["Periode Tagihan", input.billingPeriod],
    ["Jatuh Tempo", input.dueDate ? input.dueDate.slice(0, 10) : "-"],
    ["Total Tagihan", formatRupiah(input.amount)],
  ];

  let y = 52;
  doc.setFontSize(10);
  for (const [label, val] of rows) {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(113, 113, 122);
    doc.text(label, 14, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(24, 24, 27);
    doc.text(val, pageW - 14, y, { align: "right" });
    doc.setDrawColor(244, 244, 245);
    doc.line(14, y + 3, pageW - 14, y + 3);
    y += 11;
  }

  y += 6;
  doc.setFillColor(244, 244, 245);
  doc.roundedRect(14, y, pageW - 28, 30, 3, 3, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(24, 24, 27);
  doc.text("Transfer Pembayaran ke Rekening Owner:", 18, y + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  if (input.bankAccountNumber) {
    doc.text(
      `${input.bankName || "Bank"} ${input.bankAccountNumber} a.n. ${input.bankAccountHolder || input.businessName}`,
      18,
      y + 16
    );
  } else {
    doc.text("Hubungi pemilik kos untuk detail rekening.", 18, y + 16);
  }

  if (input.scanUrl) {
    const qrDataUrl = await QRCode.toDataURL(input.scanUrl, { width: 300, margin: 1 });
    doc.addImage(qrDataUrl, "PNG", pageW / 2 - 20, y + 36, 40, 40);
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text("Scan QR untuk cek status & upload bukti bayar", pageW / 2, y + 81, {
      align: "center",
    });
  }

  const safePeriod = input.billingPeriod.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const safeRoom = input.roomName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  doc.save(`tagihan-${safeRoom}-${safePeriod}.pdf`);
}
