"use client";

import * as React from "react";
import Link from "next/link";
import { Flag, CheckCircle2, EyeOff, XCircle, ExternalLink } from "lucide-react";
import { formatDateID } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";

interface ReportRow {
  id: string;
  property_id: string;
  property_title: string;
  property_slug: string;
  is_published: number;
  business_name: string;
  reporter_name: string;
  reporter_contact: string;
  reason: string;
  details: string | null;
  status: "open" | "resolved" | "dismissed";
  created_at: string;
}

export default function AdminLaporanPage() {
  const { toast } = useToast();
  const [reports, setReports] = React.useState<ReportRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/reports");
    if (!res.ok) return;
    const data = await res.json();
    setReports(data.reports ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleAction = async (
    report: ReportRow,
    status: "resolved" | "dismissed",
    hideProperty = false
  ) => {
    const res = await fetch("/api/admin/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: report.id,
        status,
        hide_property: hideProperty,
        property_id: report.property_id,
      }),
    });
    if (!res.ok) {
      toast({ title: "Gagal memproses laporan", type: "error" });
      return;
    }
    toast({
      title: hideProperty
        ? "Properti disembunyikan & laporan diselesaikan"
        : status === "resolved"
        ? "Laporan diselesaikan"
        : "Laporan diabaikan",
      type: "success",
    });
    void load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Laporan &amp; Pengaduan Kos</h1>
        <p className="text-sm text-zinc-500">
          Antrean moderasi untuk laporan properti bermasalah dari pengguna.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat laporan...</p>
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<Flag className="h-6 w-6" />}
          title="Belum ada laporan masuk"
          description="Semua properti kos saat ini dalam kondisi aman tanpa pengaduan."
        />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-zinc-900">{r.property_title}</h3>
                  <Badge
                    variant={
                      r.status === "open"
                        ? "danger"
                        : r.status === "resolved"
                        ? "success"
                        : "outline"
                    }
                  >
                    {r.status === "open"
                      ? "Perlu Tinjauan"
                      : r.status === "resolved"
                      ? "Selesai"
                      : "Diabaikan"}
                  </Badge>
                  {!r.is_published && <Badge variant="outline">Sudah Disembunyikan</Badge>}
                </div>
                <p className="text-xs font-semibold text-red-600">Alasan: {r.reason}</p>
                {r.details && <p className="text-xs text-zinc-700">{r.details}</p>}
                <p className="text-[11px] text-zinc-500">
                  Mitra: {r.business_name} · Pelapor: {r.reporter_name} ({r.reporter_contact || "-"}) ·{" "}
                  {formatDateID(r.created_at)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link href={`/kos/${r.property_slug}`} target="_blank">
                  <Button size="sm" variant="ghost">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Lihat
                  </Button>
                </Link>
                {r.status === "open" && (
                  <>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => void handleAction(r, "resolved", true)}
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      Sembunyikan Kos
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleAction(r, "resolved", false)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Selesaikan
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleAction(r, "dismissed", false)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Abaikan
                    </Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
