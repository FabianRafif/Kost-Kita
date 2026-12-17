"use client";

import * as React from "react";
import { FileDown, FileSpreadsheet, Wallet, Clock, CheckCircle2 } from "lucide-react";
import { formatRupiah, formatDateID } from "@/lib/utils";
import { exportFinanceCsv, exportFinancePdf, type FinanceRow } from "@/lib/pdf/finance-export";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";

export default function MitraKeuanganPage() {
  const [businessName, setBusinessName] = React.useState("KostKita");
  const [paidBills, setPaidBills] = React.useState<FinanceRow[]>([]);
  const [summary, setSummary] = React.useState<{ status: string; total_amount: number; total_count: number }[]>([]);
  const [periodFilter, setPeriodFilter] = React.useState("all");
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/mitra/finance");
      if (!res.ok) return;
      const data = await res.json();
      setBusinessName(data.businessName ?? "KostKita");
      setPaidBills(data.paidBills ?? []);
      setSummary(data.summary ?? []);
      setLoading(false);
    };
    void load();
  }, []);

  const periods = Array.from(new Set(paidBills.map((b) => b.billing_period)));
  const filtered = paidBills.filter((b) => periodFilter === "all" || b.billing_period === periodFilter);
  const totalFilteredIncome = filtered.reduce((acc, r) => acc + Number(r.amount), 0);

  const unpaidStat = summary.find((s) => s.status === "unpaid");
  const waitingStat = summary.find((s) => s.status === "waiting_confirmation");

  if (loading) {
    return <p className="text-sm text-zinc-500">Memuat laporan keuangan kos...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Laporan Keuangan Kos</h1>
          <p className="text-sm text-zinc-500">
            Rekap pemasukan sewa dari seluruh kamar yang sudah Lunas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={filtered.length === 0}
            onClick={() => exportFinanceCsv(businessName, filtered)}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Ekspor Excel (.csv)
          </Button>
          <Button
            size="sm"
            disabled={filtered.length === 0}
            onClick={() =>
              exportFinancePdf(
                businessName,
                periodFilter === "all" ? "Semua Periode" : periodFilter,
                totalFilteredIncome,
                filtered
              )
            }
          >
            <FileDown className="h-4 w-4" />
            Ekspor PDF
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Pemasukan Lunas</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{formatRupiah(totalFilteredIncome)}</p>
          <p className="mt-1 text-xs text-zinc-500">{filtered.length} transaksi lunas</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Menunggu Konfirmasi</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            {formatRupiah(waitingStat?.total_amount ?? 0)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">{waitingStat?.total_count ?? 0} tagihan</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Belum Dibayar</span>
            <Wallet className="h-4 w-4 text-zinc-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            {formatRupiah(unpaidStat?.total_amount ?? 0)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">{unpaidStat?.total_count ?? 0} tagihan</p>
        </Card>
      </div>

      {/* Filter & Table */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-zinc-900">Rincian Transaksi Lunas</h2>
        <div className="w-48">
          <Select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)}>
            <option value="all">Semua Periode</option>
            {periods.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" />}
          title="Belum ada pemasukan lunas"
          description="Saat tagihan kamar ditandai Lunas, rekap keuangannya akan muncul di sini."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="p-4">Properti &amp; Kamar</th>
                  <th className="p-4">Penghuni</th>
                  <th className="p-4">Periode</th>
                  <th className="p-4">Tanggal Lunas</th>
                  <th className="p-4 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="p-4">
                      <p className="font-bold text-zinc-900">{r.room_name}</p>
                      <p className="text-xs text-zinc-500">{r.property_title}</p>
                    </td>
                    <td className="p-4 text-xs text-zinc-700">{r.tenant_name || "-"}</td>
                    <td className="p-4">
                      <Badge variant="outline">{r.billing_period}</Badge>
                    </td>
                    <td className="p-4 text-xs text-zinc-500">
                      {r.paid_at ? formatDateID(r.paid_at) : "-"}
                    </td>
                    <td className="p-4 text-right font-bold text-emerald-700">
                      {formatRupiah(r.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
