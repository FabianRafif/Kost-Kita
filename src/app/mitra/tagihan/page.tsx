"use client";

import * as React from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  QrCode,
  FileDown,
  Plus,
  CheckCircle2,
  ExternalLink,
  Trash2,
  Landmark,
  Receipt,
  MessageCircle,
} from "lucide-react";
import { buildWhatsAppUrl, formatRupiah, formatDateID } from "@/lib/utils";
import { downloadRoomQrPdf, downloadRoomBillPdf } from "@/lib/pdf/room-qr-pdf";
import type { Owner, RoomBill } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";

interface RoomItem {
  id: string;
  name: string;
  room_type: string;
  monthly_price: number;
  qr_token: string | null;
  property_title: string;
}

interface BillRow extends RoomBill {
  room_name: string;
  room_qr_token: string | null;
  property_title: string;
}

export default function MitraTagihanPage() {
  const { toast } = useToast();
  const [owner, setOwner] = React.useState<Owner | null>(null);
  const [rooms, setRooms] = React.useState<RoomItem[]>([]);
  const [bills, setBills] = React.useState<BillRow[]>([]);
  const [qrPreviews, setQrPreviews] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [previewProofUrl, setPreviewProofUrl] = React.useState<string | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [roomId, setRoomId] = React.useState("");
  const [tenantName, setTenantName] = React.useState("");
  const [tenantWhatsapp, setTenantWhatsapp] = React.useState("");
  const [billingPeriod, setBillingPeriod] = React.useState("Desember 2026");
  const [amount, setAmount] = React.useState("");
  const [dueDate, setDueDate] = React.useState("2026-12-25");

  const loadData = React.useCallback(async () => {
    const res = await fetch("/api/mitra/bills");
    if (!res.ok) return;
    const data = await res.json();
    const roomList: RoomItem[] = data.rooms ?? [];
    setOwner(data.owner ?? null);
    setRooms(roomList);
    setBills(data.bills ?? []);
    if (roomList.length > 0 && !roomId) {
      setRoomId(roomList[0].id);
      setAmount(String(roomList[0].monthly_price));
    }

    const origin = window.location.origin;
    const previews: Record<string, string> = {};
    for (const r of roomList) {
      if (r.qr_token) {
        previews[r.id] = await QRCode.toDataURL(`${origin}/tagihan/${r.qr_token}`, {
          width: 240,
          margin: 1,
        });
      }
    }
    setQrPreviews(previews);
    setLoading(false);
  }, [roomId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRoomSelect = (selectedId: string) => {
    setRoomId(selectedId);
    const found = rooms.find((r) => r.id === selectedId);
    if (found) setAmount(String(found.monthly_price));
  };

  const handleCreateBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/mitra/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: roomId,
          tenant_name: tenantName,
          tenant_whatsapp: tenantWhatsapp,
          billing_period: billingPeriod,
          amount: Number(amount),
          due_date: dueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal membuat tagihan", description: data.error, type: "error" });
        return;
      }
      toast({ title: "Tagihan kamar ditambahkan", type: "success" });
      setModalOpen(false);
      setTenantName("");
      setTenantWhatsapp("");
      void loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (
    id: string,
    status: "unpaid" | "waiting_confirmation" | "paid"
  ) => {
    const res = await fetch("/api/mitra/bills", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      toast({ title: "Gagal mengubah status", type: "error" });
      return;
    }
    toast({
      title: status === "paid" ? "Tagihan ditandai Lunas" : "Status tagihan diperbarui",
      type: "success",
    });
    void loadData();
  };

  const handleDeleteBill = async (id: string) => {
    const res = await fetch(`/api/mitra/bills?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    toast({ title: "Tagihan dihapus", type: "success" });
    void loadData();
  };

  const handleDownloadRoomQr = async (room: RoomItem) => {
    if (!room.qr_token) {
      toast({ title: "Token QR kamar belum tersedia", type: "error" });
      return;
    }
    await downloadRoomQrPdf({
      businessName: owner?.business_name ?? "KostKita",
      propertyTitle: room.property_title,
      roomName: room.name,
      roomType: room.room_type,
      scanUrl: `${window.location.origin}/tagihan/${room.qr_token}`,
      bankName: owner?.bank_name,
      bankAccountNumber: owner?.bank_account_number,
      bankAccountHolder: owner?.bank_account_holder,
    });
    toast({ title: `PDF QR ${room.name} diunduh`, type: "success" });
  };

  const handleAutoGenerateBills = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/mitra/bills/generate", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal membuat tagihan otomatis", description: data.error, type: "error" });
        return;
      }
      toast({
        title: `${data.createdCount} tagihan ${data.billingPeriod} dibuat`,
        description:
          data.skippedCount > 0
            ? `${data.skippedCount} kamar sudah punya tagihan periode ini.`
            : "Penghuni tetap membayar lewat QR unik tiap kamar.",
        type: "success",
      });
      void loadData();
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-zinc-500">Memuat data tagihan & QR kamar...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Tagihan & QR Kamar</h1>
          <p className="text-sm text-zinc-500">
            Setiap kamar memiliki QR Code unik untuk cek tagihan & transfer langsung ke rekening kamu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => void handleAutoGenerateBills()}
            isLoading={generating}
            disabled={rooms.length === 0}
          >
            Buat Tagihan Bulan Ini (Otomatis)
          </Button>
          <Button onClick={() => setModalOpen(true)} disabled={rooms.length === 0}>
            <Plus className="h-4 w-4" />
            Buat Tagihan Kamar
          </Button>
        </div>
      </div>

      {/* Owner Bank Info Banner */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-50">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-white shrink-0">
            <Landmark className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Rekening Tujuan Pembayaran Penghuni
            </p>
            {owner?.bank_account_number ? (
              <p className="text-sm font-bold text-zinc-900">
                {owner.bank_name} · {owner.bank_account_number} (a.n. {owner.bank_account_holder || owner.business_name})
              </p>
            ) : (
              <p className="text-sm text-amber-700 font-medium">
                Belum diatur — silakan isi rekening bank kamu di Pengaturan Akun.
              </p>
            )}
          </div>
        </div>
        <Link href="/mitra/pengaturan">
          <Button size="sm" variant="outline">
            Atur Rekening
          </Button>
        </Link>
      </Card>

      {/* Unique QR Code per Room */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
          <QrCode className="h-4 w-4" />
          QR Code Unik per Kamar (Siap Cetak PDF)
        </h2>
        {rooms.length === 0 ? (
          <EmptyState
            icon={<QrCode className="h-6 w-6" />}
            title="Belum ada kamar"
            description="Tambahkan kamar terlebih dahulu di menu Data Kamar untuk menghasilkan QR unik."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => (
              <Card key={room.id} className="p-4 flex flex-col justify-between gap-4">
                <div className="flex items-start gap-3">
                  {qrPreviews[room.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={qrPreviews[room.id]}
                      alt={`QR ${room.name}`}
                      className="h-20 w-20 rounded-xl border border-zinc-200 bg-white p-1 shrink-0"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-xl bg-zinc-100 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs text-zinc-500 truncate">{room.property_title}</p>
                    <h3 className="text-sm font-bold text-zinc-900 truncate">{room.name}</h3>
                    <p className="text-xs text-zinc-500">{room.room_type}</p>
                    <p className="text-xs font-semibold text-zinc-800 mt-1">
                      {formatRupiah(room.monthly_price)}/bln
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    className="flex-1 gap-1.5"
                    onClick={() => void handleDownloadRoomQr(room)}
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Download PDF QR
                  </Button>
                  {room.qr_token && (
                    <Link href={`/tagihan/${room.qr_token}`} target="_blank">
                      <Button size="sm" variant="outline" title="Buka halaman scan QR">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Room Bills List */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
          <Receipt className="h-4 w-4" />
          Daftar Tagihan Kamar
        </h2>
        {bills.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-6 w-6" />}
            title="Belum ada tagihan"
            description="Klik 'Buat Tagihan Kamar' untuk menambahkan tagihan bulanan penghuni."
          />
        ) : (
          <div className="space-y-3">
            {bills.map((bill) => (
              <Card
                key={bill.id}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-zinc-900">
                      {bill.room_name} · {bill.billing_period}
                    </h3>
                    <Badge
                      variant={
                        bill.status === "paid"
                          ? "success"
                          : bill.status === "waiting_confirmation"
                          ? "warning"
                          : "outline"
                      }
                    >
                      {bill.status === "paid"
                        ? "Lunas"
                        : bill.status === "waiting_confirmation"
                        ? "Menunggu Konfirmasi"
                        : "Belum Bayar"}
                    </Badge>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {bill.property_title} · Penghuni: {bill.tenant_name || "-"} · Jatuh tempo:{" "}
                    {bill.due_date ? formatDateID(bill.due_date) : "-"}
                  </p>
                  <p className="text-sm font-bold text-zinc-900">{formatRupiah(bill.amount)}</p>
                  {bill.payment_notes && (
                    <p className="text-xs text-zinc-600">Catatan penghuni: {bill.payment_notes}</p>
                  )}
                  {bill.proof_url && (
                    <button
                      type="button"
                      onClick={() => setPreviewProofUrl(bill.proof_url ?? null)}
                      className="inline-block text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Lihat Bukti Transfer →
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {bill.status !== "paid" && bill.tenant_whatsapp && (
                    <a
                      href={buildWhatsAppUrl(
                        bill.tenant_whatsapp,
                        `Halo ${bill.tenant_name || "Kak"}, pengingat tagihan sewa kamar *${bill.room_name}* (${bill.property_title}) periode *${bill.billing_period}* sebesar *${formatRupiah(bill.amount)}*${bill.due_date ? ` (jatuh tempo ${formatDateID(bill.due_date)})` : ""}.${bill.room_qr_token && typeof window !== "undefined" ? ` Silakan cek & bayar melalui link QR kamar: ${window.location.origin}/tagihan/${bill.room_qr_token}` : ""}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Kirim WA
                    </a>
                  )}
                  {bill.status !== "paid" && (
                    <Button
                      size="sm"
                      onClick={() => void handleUpdateStatus(bill.id, "paid")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {bill.status === "waiting_confirmation" ? "Verifikasi Lunas" : "Tandai Lunas"}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void downloadRoomBillPdf({
                        businessName: owner?.business_name ?? "KostKita",
                        propertyTitle: bill.property_title,
                        roomName: bill.room_name,
                        tenantName: bill.tenant_name,
                        billingPeriod: bill.billing_period,
                        amount: bill.amount,
                        dueDate: bill.due_date,
                        status: bill.status,
                        bankName: owner?.bank_name,
                        bankAccountNumber: owner?.bank_account_number,
                        bankAccountHolder: owner?.bank_account_holder,
                        scanUrl: bill.room_qr_token
                          ? `${window.location.origin}/tagihan/${bill.room_qr_token}`
                          : undefined,
                      })
                    }
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    PDF Tagihan
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600 hover:bg-red-50"
                    onClick={() => void handleDeleteBill(bill.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create Bill Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Buat Tagihan Kamar"
      >
        <form onSubmit={handleCreateBill} className="space-y-4">
          <Select
            label="Pilih Kamar"
            value={roomId}
            onChange={(e) => handleRoomSelect(e.target.value)}
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.property_title} — {r.name}
              </option>
            ))}
          </Select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Nama Penghuni"
              placeholder="Nadia Putri"
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
            />
            <Input
              label="WhatsApp Penghuni"
              placeholder="08123456789"
              value={tenantWhatsapp}
              onChange={(e) => setTenantWhatsapp(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Periode Tagihan"
              required
              placeholder="Desember 2026"
              value={billingPeriod}
              onChange={(e) => setBillingPeriod(e.target.value)}
            />
            <Input
              label="Nominal (Rp)"
              type="number"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <Input
            label="Jatuh Tempo"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <Button type="submit" className="w-full" isLoading={saving}>
            Simpan Tagihan
          </Button>
        </form>
      </Modal>

      {/* Preview Bukti Transfer Modal */}
      <Modal
        open={Boolean(previewProofUrl)}
        onClose={() => setPreviewProofUrl(null)}
        title="Bukti Transfer Penghuni"
      >
        {previewProofUrl && (
          <div className="space-y-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewProofUrl}
              alt="Bukti Transfer"
              className="w-full max-h-[70vh] object-contain rounded-2xl border border-zinc-200 bg-zinc-50"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
