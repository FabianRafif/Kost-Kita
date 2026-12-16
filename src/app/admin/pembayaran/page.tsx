"use client";

import * as React from "react";
import { CheckCircle2, XCircle, Eye, QrCode } from "lucide-react";
import { formatDateID, formatRupiah } from "@/lib/utils";
import type { Payment } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";

const STATUS_MAP: Record<string, { label: string; variant: "warning" | "success" | "danger" | "default" }> = {
  pending_payment: { label: "Menunggu Bayar", variant: "default" },
  waiting_verification: { label: "Perlu Verifikasi", variant: "warning" },
  approved: { label: "Disetujui", variant: "success" },
  rejected: { label: "Ditolak", variant: "danger" },
  expired: { label: "Kedaluwarsa", variant: "default" },
};

export default function AdminPembayaranPage() {
  const { toast } = useToast();
  const [payments, setPayments] = React.useState<Payment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [selected, setSelected] = React.useState<Payment | null>(null);
  const [signedProofUrl, setSignedProofUrl] = React.useState<string>("");
  const [reason, setReason] = React.useState("");
  const [processing, setProcessing] = React.useState(false);

  const loadPayments = React.useCallback(async () => {
    const res = await fetch("/api/admin/payments");
    if (!res.ok) return;
    const data = await res.json();
    setPayments((data.payments as Payment[]) ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void loadPayments();
    }, 0);
    const es = new EventSource("/api/realtime/stream");
    es.onmessage = (e) => {
      try {
        const evt = JSON.parse(e.data);
        if (evt.topic === "payments") {
          void loadPayments();
        }
      } catch {
        // ignore
      }
    };
    return () => {
      clearTimeout(timer);
      es.close();
    };
  }, [loadPayments]);

  const openDetail = async (payment: Payment) => {
    setSelected(payment);
    setReason("");
    setSignedProofUrl("");
    if (payment.proof_url) {
      if (payment.proof_url.startsWith("http") || payment.proof_url.startsWith("/")) {
        setSignedProofUrl(payment.proof_url);
      } else {
        setSignedProofUrl(`/api/files/payment-proof?path=${encodeURIComponent(payment.proof_url)}`);
      }
    }
  };

  const handleDecision = async (decision: "approved" | "rejected") => {
    if (!selected) return;
    if (decision === "rejected" && !reason.trim()) {
      toast({
        title: "Alasan penolakan wajib diisi",
        description: "Jelaskan mengapa bukti pembayaran ditolak agar mitra bisa memperbaiki.",
        type: "error",
      });
      return;
    }

    setProcessing(true);
    try {
      const res = await fetch("/api/admin/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payment_id: selected.id,
          decision,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal memproses", description: data.error, type: "error" });
        return;
      }

      toast({
        title: decision === "approved" ? "Pembayaran Disetujui" : "Pembayaran Ditolak",
        description:
          decision === "approved"
            ? "Langganan mitra otomatis aktif dan properti dipublikasikan."
            : "Mitra telah diberi notifikasi penolakan.",
        type: "success",
      });
      setSelected(null);
      loadPayments();
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Verifikasi Pembayaran QRIS</h1>
        <p className="text-sm text-zinc-500">
          Periksa mutasi masuk pada aplikasi merchant sebelum menyetujui langganan mitra.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat daftar pembayaran...</p>
      ) : payments.length === 0 ? (
        <EmptyState
          icon={<QrCode className="h-6 w-6" />}
          title="Belum ada transaksi"
          description="Transaksi QRIS dari mitra akan muncul di sini."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="p-4">Mitra</th>
                  <th className="p-4">Invoice</th>
                  <th className="p-4">Paket</th>
                  <th className="p-4">Nominal</th>
                  <th className="p-4">Tanggal</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {payments.map((p) => {
                  const st = STATUS_MAP[p.status];
                  return (
                    <tr key={p.id} className="hover:bg-zinc-50/50">
                      <td className="p-4 font-semibold text-zinc-900">
                        {p.owners?.business_name ?? "-"}
                      </td>
                      <td className="p-4 font-mono text-xs text-zinc-700">{p.invoice_number}</td>
                      <td className="p-4 text-zinc-600">
                        {p.packages?.name} ({p.billing_cycle === "yearly" ? "Tahunan" : "Bulanan"})
                      </td>
                      <td className="p-4 font-bold text-zinc-900">{formatRupiah(p.amount)}</td>
                      <td className="p-4 text-zinc-500">{formatDateID(p.created_at)}</td>
                      <td className="p-4">
                        <Badge variant={st?.variant ?? "default"}>{st?.label ?? p.status}</Badge>
                      </td>
                      <td className="p-4 text-right">
                        <Button size="sm" variant="outline" onClick={() => openDetail(p)} className="gap-1.5">
                          <Eye className="h-3.5 w-3.5" />
                          Detail
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Detail Verifikasi Pembayaran"
        description={selected?.invoice_number}
        maxWidthClass="max-w-lg"
      >
        {selected && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-zinc-50 p-4 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-500">Mitra</span>
                <span className="font-semibold text-zinc-900">{selected.owners?.business_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Paket</span>
                <span className="font-semibold text-zinc-900">
                  {selected.packages?.name} ({selected.billing_cycle})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Nominal Harus Dibayar</span>
                <span className="font-bold text-zinc-900">{formatRupiah(selected.amount)}</span>
              </div>
              {selected.payment_notes && (
                <div className="pt-2 border-t border-zinc-200 text-xs text-zinc-600">
                  Catatan Mitra: {selected.payment_notes}
                </div>
              )}
            </div>

            {signedProofUrl ? (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-zinc-700">Bukti Transfer Mitra</p>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={signedProofUrl}
                  alt="Bukti Transfer QRIS"
                  className="max-h-72 w-full rounded-2xl border border-zinc-200 object-contain bg-zinc-50"
                />
              </div>
            ) : (
              <p className="text-xs text-zinc-500">Mitra belum mengunggah bukti pembayaran.</p>
            )}

            {selected.status === "waiting_verification" && (
              <>
                <Textarea
                  label="Catatan / Alasan (Wajib jika menolak)"
                  placeholder="Contoh: Dana masuk sesuai nominal / Nominal kurang"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <Button
                    variant="danger"
                    isLoading={processing}
                    onClick={() => handleDecision("rejected")}
                    className="gap-1.5"
                  >
                    <XCircle className="h-4 w-4" />
                    Tolak
                  </Button>
                  <Button
                    isLoading={processing}
                    onClick={() => handleDecision("approved")}
                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Setujui & Aktifkan
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
