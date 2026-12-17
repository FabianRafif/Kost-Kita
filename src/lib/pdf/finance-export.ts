import { jsPDF } from "jspdf";
import { formatRupiah } from "@/lib/utils";

export interface FinanceRow {
  id: string;
  property_title: string;
  room_name: string;
  tenant_name: string;
  billing_period: string;
  amount: number;
  paid_at: string | null;
}

export function exportFinanceCsv(businessName: string, rows: FinanceRow[]) {
  const headers = ["Properti", "Kamar", "Penghuni", "Periode", "Nominal (Rp)", "Tanggal Lunas"];
  const escape = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    headers.map(escape).join(","),
    ...rows.map((r) =>
      [
        r.property_title,
        r.room_name,
        r.tenant_name || "-",
        r.billing_period,
        r.amount,
        r.paid_at ? r.paid_at.slice(0, 10) : "-",
      ]
        .map(escape)
        .join(",")
    ),
  ];

  // UTF-8 BOM for Microsoft Excel compatibility
  const csv = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `laporan-keuangan-${businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportFinancePdf(
  businessName: string,
  periodLabel: string,
  totalIncome: number,
  rows: FinanceRow[]
) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 91, 255);
  doc.rect(0, 0, pageW, 30, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("LAPORAN KEUANGAN PEMASUKAN KOS", 14, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`${businessName} · Periode: ${periodLabel}`, 14, 22);

  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`Total Pemasukan Lunas: ${formatRupiah(totalIncome)} (${rows.length} transaksi)`, 14, 42);

  let y = 52;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 5, pageW - 28, 8, "F");
  doc.setFontSize(9);
  doc.text("Properti / Kamar", 16, y);
  doc.text("Penghuni", 85, y);
  doc.text("Periode", 125, y);
  doc.text("Nominal", pageW - 16, y, { align: "right" });

  y += 8;
  doc.setFont("helvetica", "normal");
  for (const r of rows) {
    if (y > 275) {
      doc.addPage();
      y = 20;
    }
    doc.text(`${r.property_title.slice(0, 22)} · ${r.room_name}`, 16, y);
    doc.text((r.tenant_name || "-").slice(0, 18), 85, y);
    doc.text(r.billing_period.slice(0, 16), 125, y);
    doc.text(formatRupiah(r.amount), pageW - 16, y, { align: "right" });
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y + 2.5, pageW - 14, y + 2.5);
    y += 8;
  }

  doc.save(`laporan-keuangan-${businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.pdf`);
}
