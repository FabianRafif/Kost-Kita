"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import {
  Building2,
  Copy,
  Check,
  FileDown,
  Landmark,
  MessageCircle,
  Upload,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { formatRupiah, formatDateID, buildWhatsAppUrl } from "@/lib/utils";
import { downloadRoomBillPdf } from "@/lib/pdf/room-qr-pdf";
import type { RoomBill } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface RoomPublicInfo {
  id: string;
  name: string;
  room_type: string;
  monthly_price: number;
  qr_token: string;
  property_title: string;
  property_address: string;
  property_city: string;
  business_name: string;
  whatsapp_number: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
}

export default function PublicTagihanQrPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ?? "";
  const { toast } = useToast();

  const [room, setRoom] = React.useState<RoomPublicInfo | null>(null);
  const [bills, setBills] = React.useState<RoomBill[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  const [activeBillId, setActiveBillId] = React.useState<string | null>(null);
  const [notes, setNotes] = React.useState("");
  const [proofFile, setProofFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/tagihan/${encodeURIComponent(token)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Tagihan kamar tidak ditemukan.");
        return;
      }
      setRoom(data.room);
      setBills(data.bills ?? []);
    } finally {
      setLoading(false);
    }
  }, [token]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopyAccount = async () => {
    if (!room?.bank_account_number) return;
    await navigator.clipboard.writeText(room.bank_account_number);
    setCopied(true);
    toast({ title: "Nomor rekening disalin", type: "success" });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirmPayment = async (e: React.FormEvent, billId: string) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("bill_id", billId);
      formData.append("payment_notes", notes);
      if (proofFile) {
        formData.append("file", proofFile);
      }

      const res = await fetch(`/api/tagihan/${encodeURIComponent(token)}`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal mengirim konfirmasi", description: data.error, type: "error" });
        return;
      }
      toast({
        title: "Konfirmasi pembayaran terkirim",
        description: "Pemilik kos akan memeriksa bukti transfer kamu.",
        type: "success",
      });
      setActiveBillId(null);
      setNotes("");
      setProofFile(null);
      void loadData();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <p className="text-sm text-zinc-500">Memuat info tagihan kamar...</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-6 text-center space-y-2">
          <AlertCircle className="h-8 w-8 text-red-500 mx-auto" />
          <h1 className="text-lg font-bold text-zinc-900">QR Tagihan Tidak Ditemukan</h1>
          <p className="text-sm text-zinc-500">{error || "Pastikan kamu memindai QR kamar yang benar."}</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 py-8 px-4">
      <div className="mx-auto max-w-xl space-y-5">
        {/* Header Card */}
        <Card className="p-6 bg-zinc-900 text-white border-0">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs text-zinc-300">
                <Building2 className="h-3.5 w-3.5" />
                {room.business_name} · {room.property_title}
              </div>
              <h1 className="text-2xl font-bold">{room.name}</h1>
              <p className="text-xs text-zinc-300">
                {room.room_type} · {room.property_address}, {room.property_city}
              </p>
            </div>
            {room.whatsapp_number && (
              <a
                href={buildWhatsAppUrl(
                  room.whatsapp_number,
                  `Halo ${room.business_name}, saya penghuni ${room.name} (${room.property_title}) ingin konfirmasi tagihan.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-white/25 shrink-0"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Chat Owner
              </a>
            )}
          </div>
        </Card>

        {/* Owner Bank Account */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-zinc-700" />
            <h2 className="text-sm font-bold text-zinc-900">Rekening Pembayaran Owner Kost</h2>
          </div>
          {room.bank_account_number ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-zinc-100 p-4">
              <div>
                <p className="text-xs font-semibold text-zinc-500">{room.bank_name || "Bank Transfer"}</p>
                <p className="text-lg font-bold tracking-wide text-zinc-900">
                  {room.bank_account_number}
                </p>
                <p className="text-xs text-zinc-600">
                  a.n. {room.bank_account_holder || room.business_name}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void handleCopyAccount()}>
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Tersalin" : "Salin Rekening"}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">
              Pemilik kos belum mengisi nomor rekening. Silakan hubungi pemilik melalui WhatsApp.
            </p>
          )}
        </Card>

        {/* Bills List */}
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-zinc-900">Daftar Tagihan Kamar</h2>
          {bills.length === 0 ? (
            <Card className="p-6 text-center text-sm text-zinc-500">
              Belum ada tagihan untuk kamar ini.
            </Card>
          ) : (
            bills.map((bill) => (
              <Card key={bill.id} className="p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-zinc-900">{bill.billing_period}</h3>
                      <Badge
                        variant={
                          bill.status === "paid"
                            ? "success"
                            : bill.status === "waiting_confirmation"
                            ? "warning"
                            : "outline"
                        }
                      >
                        {bill.status === "paid" ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Lunas
                          </span>
                        ) : bill.status === "waiting_confirmation" ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" /> Menunggu Konfirmasi
                          </span>
                        ) : (
                          "Belum Bayar"
                        )}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-500">
                      Penghuni: {bill.tenant_name || "-"} · Jatuh tempo:{" "}
                      {bill.due_date ? formatDateID(bill.due_date) : "-"}
                    </p>
                    <p className="text-xl font-bold text-zinc-900">{formatRupiah(bill.amount)}</p>
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void downloadRoomBillPdf({
                        businessName: room.business_name,
                        propertyTitle: room.property_title,
                        roomName: room.name,
                        tenantName: bill.tenant_name,
                        billingPeriod: bill.billing_period,
                        amount: bill.amount,
                        dueDate: bill.due_date,
                        status: bill.status,
                        bankName: room.bank_name,
                        bankAccountNumber: room.bank_account_number,
                        bankAccountHolder: room.bank_account_holder,
                        scanUrl: window.location.href,
                      })
                    }
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Download PDF
                  </Button>
                </div>

                {bill.status === "unpaid" && (
                  <div className="pt-2 border-t border-zinc-100">
                    {activeBillId === bill.id ? (
                      <form
                        onSubmit={(e) => void handleConfirmPayment(e, bill.id)}
                        className="space-y-3"
                      >
                        <Input
                          label="Catatan Transfer (Opsional)"
                          placeholder="Contoh: Transfer dari BCA a.n. Nadia"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                        <div>
                          <label className="block text-sm font-medium text-zinc-800 mb-1.5">
                            Upload Bukti Transfer (Opsional)
                          </label>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                            className="block w-full text-xs text-zinc-600 file:mr-3 file:rounded-xl file:border-0 file:bg-zinc-900 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-zinc-800"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <Button type="submit" size="sm" isLoading={submitting}>
                            <Upload className="h-3.5 w-3.5" />
                            Kirim Konfirmasi Bayar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setActiveBillId(null)}
                          >
                            Batal
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <Button size="sm" onClick={() => setActiveBillId(bill.id)}>
                        Saya Sudah Transfer ke Rekening Owner
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
