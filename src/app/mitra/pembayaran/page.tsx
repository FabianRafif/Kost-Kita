"use client";

import * as React from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { QrCode, Download, CheckCircle2, Clock, XCircle, Copy } from "lucide-react";
import { formatDateID, formatRupiah } from "@/lib/utils";
import { buildDynamicQrisPayload, decodeQrFromImageUrl } from "@/lib/qris";
import type { Payment, QrisConfig } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import { useToast } from "@/components/ui/toast";

const STATUS_BADGE: Record<string, { label: string; variant: "warning" | "success" | "danger" | "default" }> = {
  pending_payment: { label: "Menunggu Pembayaran", variant: "warning" },
  waiting_verification: { label: "Menunggu Verifikasi Admin", variant: "warning" },
  approved: { label: "Disetujui", variant: "success" },
  rejected: { label: "Ditolak", variant: "danger" },
  expired: { label: "Kedaluwarsa", variant: "default" },
};

export default function MitraPembayaranPage() {
  const { toast } = useToast();
  const [ownerId, setOwnerId] = React.useState("");
  const [payments, setPayments] = React.useState<Payment[]>([]);
  const [qrisConfig, setQrisConfig] = React.useState<QrisConfig | null>(null);
  const [proofImages, setProofImages] = React.useState<UploadedImageItem[]>([]);
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [dynamicQrUrl, setDynamicQrUrl] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    const res = await fetch("/api/mitra/payments");
    if (!res.ok) return;
    const data = await res.json();
    setOwnerId(data.ownerId ?? "");
    setPayments((data.payments as Payment[]) ?? []);
    setQrisConfig((data.qrisConfig as QrisConfig) ?? null);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    const es = new EventSource("/api/realtime/stream");
    es.onmessage = (e) => {
      try {
        const evt = JSON.parse(e.data);
        if (evt.topic === "payments" || evt.topic === "subscriptions") {
          void loadData();
        }
      } catch {
        // ignore
      }
    };
    return () => {
      clearTimeout(timer);
      es.close();
    };
  }, [loadData]);

  const activeInvoice = payments.find((p) =>
    ["pending_payment", "waiting_verification"].includes(p.status)
  );

  React.useEffect(() => {
    let cancelled = false;
    async function generateDynamicQr() {
      if (!activeInvoice || !qrisConfig) {
        setDynamicQrUrl(null);
        return;
      }
      let staticPayload = qrisConfig.qris_payload?.trim() || "";
      if (!staticPayload && qrisConfig.qris_image_url) {
        staticPayload = (await decodeQrFromImageUrl(qrisConfig.qris_image_url)) ?? "";
      }
      if (!staticPayload) {
        if (!cancelled) setDynamicQrUrl(null);
        return;
      }
      const dynamicPayload = buildDynamicQrisPayload(staticPayload, Number(activeInvoice.amount));
      if (!dynamicPayload) {
        if (!cancelled) setDynamicQrUrl(null);
        return;
      }
      const dataUrl = await QRCode.toDataURL(dynamicPayload, {
        width: 320,
        margin: 2,
      });
      if (!cancelled) setDynamicQrUrl(dataUrl);
    }
    void generateDynamicQr();
    return () => {
      cancelled = true;
    };
  }, [activeInvoice, qrisConfig]);

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInvoice) return;
    if (proofImages.length === 0) {
      toast({ title: "Unggah bukti transfer", description: "Pilih screenshot bukti pembayaran QRIS.", type: "error" });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/mitra/payments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payment_id: activeInvoice.id,
          proof_url: proofImages[0].storage_path || proofImages[0].image_url,
          payment_notes: notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal mengirim bukti", description: data.error, type: "error" });
        return;
      }

      toast({
        title: "Bukti pembayaran terkirim",
        description: "Admin akan memverifikasi pembayaran QRIS kamu. Langganan aktif setelah disetujui.",
        type: "success",
      });
      setProofImages([]);
      setNotes("");
      loadData();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Pembayaran QRIS Manual</h1>
          <p className="text-sm text-zinc-500">
            Scan QRIS resmi platform dan unggah bukti transfer untuk verifikasi admin.
          </p>
        </div>
        <Link href="/mitra/langganan">
          <Button size="sm" variant="outline">
            Pilih Paket
          </Button>
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat data pembayaran...</p>
      ) : (
        <>
          {activeInvoice ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* QRIS Display */}
              <Card className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-zinc-500">Invoice</p>
                    <p className="text-base font-bold text-zinc-900">{activeInvoice.invoice_number}</p>
                  </div>
                  <Badge variant={STATUS_BADGE[activeInvoice.status]?.variant ?? "default"}>
                    {STATUS_BADGE[activeInvoice.status]?.label ?? activeInvoice.status}
                  </Badge>
                </div>

                <div className="rounded-2xl bg-zinc-50 p-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Paket</span>
                    <span className="font-semibold text-zinc-900">
                      {activeInvoice.packages?.name} ({activeInvoice.packages?.max_rooms} kamar)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Durasi</span>
                    <span className="font-semibold text-zinc-900">
                      {activeInvoice.billing_cycle === "yearly" ? "1 Tahun (365 hari)" : "1 Bulan (30 hari)"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-zinc-200 pt-2">
                    <span className="font-semibold text-zinc-900">Total Pembayaran</span>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-zinc-900">
                        {formatRupiah(activeInvoice.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(String(activeInvoice.amount));
                          toast({ title: "Nominal disalin", type: "info" });
                        }}
                        className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                        title="Salin nominal"
                        aria-label="Salin nominal"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Official QRIS Image */}
                <div className="flex flex-col items-center rounded-2xl border border-zinc-200 bg-white p-5 text-center">
                  <p className="text-xs font-bold text-zinc-900">
                    {qrisConfig?.merchant_name || "KostKita Indonesia SaaS"}
                  </p>
                  {qrisConfig?.merchant_id && (
                    <p className="text-[11px] text-zinc-500 mb-3">NMID: {qrisConfig.merchant_id}</p>
                  )}

                  {dynamicQrUrl ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={dynamicQrUrl}
                        alt="QRIS Dinamis KostKita"
                        className="h-60 w-60 rounded-2xl object-contain border border-zinc-100"
                      />
                      <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Nominal {formatRupiah(activeInvoice.amount)} Otomatis Terisi Saat Scan
                      </span>
                    </>
                  ) : qrisConfig?.qris_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrisConfig.qris_image_url}
                      alt="QRIS Pembayaran KostKita"
                      className="h-60 w-60 rounded-2xl object-contain border border-zinc-100"
                    />
                  ) : (
                    <div className="flex h-52 w-52 flex-col items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500 p-4">
                      <QrCode className="h-12 w-12 mb-2" />
                      <p className="text-xs">
                        Gambar QRIS belum diunggah oleh Super Admin di Pengaturan QRIS.
                      </p>
                    </div>
                  )}

                  {(dynamicQrUrl || qrisConfig?.qris_image_url) && (
                    <a
                      href={dynamicQrUrl || qrisConfig?.qris_image_url || ""}
                      download={`QRIS-${activeInvoice.invoice_number}.png`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3"
                    >
                      <Button size="sm" variant="outline" className="gap-1.5">
                        <Download className="h-4 w-4" />
                        Simpan QRIS
                      </Button>
                    </a>
                  )}
                </div>

                {qrisConfig?.instructions && (
                  <p className="text-xs text-zinc-600 whitespace-pre-line leading-relaxed">
                    {qrisConfig.instructions}
                  </p>
                )}
              </Card>

              {/* Proof Upload Form */}
              <Card className="p-6 space-y-4">
                <h2 className="text-base font-bold text-zinc-900">Unggah Bukti Pembayaran</h2>
                {activeInvoice.status === "waiting_verification" ? (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                      <Clock className="h-4 w-4" />
                      Menunggu Verifikasi Super Admin
                    </div>
                    <p className="text-xs text-amber-800">
                      Bukti pembayaran kamu sudah kami terima dan sedang diperiksa pada aplikasi merchant. Langganan akan aktif otomatis setelah disetujui admin.
                    </p>
                  </div>
                ) : null}

                <form onSubmit={handleUploadProof} className="space-y-4">
                  {ownerId && (
                    <ImageUploader
                      bucket="payment-proofs"
                      folderPrefix={`${ownerId}/proofs`}
                      images={proofImages}
                      onChange={setProofImages}
                      multiple={false}
                      label="Screenshot Bukti Transfer QRIS"
                      helperText="Pastikan nominal, tanggal, dan status berhasil terlihat jelas."
                    />
                  )}
                  <Textarea
                    label="Catatan Pembayaran (Opsional)"
                    placeholder="Contoh: Transfer dari BCA atas nama Budi"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                  <Button type="submit" className="w-full" isLoading={submitting}>
                    {activeInvoice.status === "waiting_verification"
                      ? "Perbarui Bukti Pembayaran"
                      : "Kirim Bukti Pembayaran"}
                  </Button>
                </form>
              </Card>
            </div>
          ) : (
            <EmptyState
              icon={<QrCode className="h-6 w-6" />}
              title="Tidak ada tagihan aktif"
              description="Pilih paket langganan terlebih dahulu untuk membuat invoice pembayaran QRIS."
              action={
                <Link href="/mitra/langganan">
                  <Button size="sm">Lihat Paket Langganan</Button>
                </Link>
              }
            />
          )}

          {/* Payment History */}
          <Card className="p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-900">Riwayat Pembayaran</h2>
            {payments.length === 0 ? (
              <p className="text-sm text-zinc-500">Belum ada riwayat transaksi.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b border-zinc-200 text-xs text-zinc-500">
                    <tr>
                      <th className="py-3 pr-4">Invoice</th>
                      <th className="py-3 pr-4">Paket</th>
                      <th className="py-3 pr-4">Nominal</th>
                      <th className="py-3 pr-4">Tanggal</th>
                      <th className="py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {payments.map((p) => {
                      const badge = STATUS_BADGE[p.status];
                      return (
                        <tr key={p.id}>
                          <td className="py-3 pr-4 font-medium text-zinc-900">{p.invoice_number}</td>
                          <td className="py-3 pr-4 text-zinc-600">
                            {p.packages?.name} ({p.billing_cycle === "yearly" ? "Tahunan" : "Bulanan"})
                          </td>
                          <td className="py-3 pr-4 font-semibold text-zinc-900">
                            {formatRupiah(p.amount)}
                          </td>
                          <td className="py-3 pr-4 text-zinc-500">{formatDateID(p.created_at)}</td>
                          <td className="py-3">
                            <Badge variant={badge?.variant ?? "default"}>
                              {p.status === "approved" && <CheckCircle2 className="h-3 w-3" />}
                              {p.status === "rejected" && <XCircle className="h-3 w-3" />}
                              {badge?.label ?? p.status}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
