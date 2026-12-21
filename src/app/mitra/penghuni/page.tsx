"use client";

import * as React from "react";
import {
  UserCheck,
  Plus,
  Calendar,
  Phone,
  CheckCircle2,
  XCircle,
  LogOut,
  FileText,
} from "lucide-react";
import { formatDateID, formatRupiah, buildWhatsAppUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import { useToast } from "@/components/ui/toast";

interface TenantRow {
  id: string;
  room_id: string;
  room_name: string;
  room_type: string;
  property_title: string;
  tenant_name: string;
  tenant_whatsapp: string;
  check_in_date: string;
  next_due_date: string | null;
  emergency_contact: string;
  ktp_image_url: string | null;
  monthly_rent: number;
  status: "active" | "ended";
}

interface BookingRow {
  id: string;
  property_title: string;
  room_name: string;
  qr_token?: string | null;
  applicant_name: string;
  applicant_whatsapp: string;
  start_date: string;
  duration_type: "bulanan" | "tahunan";
  duration_count: number;
  notes: string | null;
  ktp_image_url?: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled";
}

interface RoomOption {
  id: string;
  name: string;
  property_title: string;
  monthly_price: number;
  is_available: number;
}

export default function MitraPenghuniPage() {
  const { toast } = useToast();
  const [ownerId, setOwnerId] = React.useState("");
  const [tenants, setTenants] = React.useState<TenantRow[]>([]);
  const [bookings, setBookings] = React.useState<BookingRow[]>([]);
  const [rooms, setRooms] = React.useState<RoomOption[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [roomId, setRoomId] = React.useState("");
  const [tenantName, setTenantName] = React.useState("");
  const [tenantWa, setTenantWa] = React.useState("");
  const [checkInDate, setCheckInDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [nextDueDate, setNextDueDate] = React.useState("");
  const [emergencyContact, setEmergencyContact] = React.useState("");
  const [monthlyRent, setMonthlyRent] = React.useState("");
  const [ktpImages, setKtpImages] = React.useState<UploadedImageItem[]>([]);

  const loadData = React.useCallback(async () => {
    const res = await fetch("/api/mitra/tenants");
    if (!res.ok) return;
    const data = await res.json();
    setOwnerId(data.ownerId ?? "");
    setTenants(data.tenants ?? []);
    setBookings(data.bookings ?? []);
    const rList: RoomOption[] = data.rooms ?? [];
    setRooms(rList);
    if (rList.length > 0 && !roomId) {
      setRoomId(rList[0].id);
      setMonthlyRent(String(rList[0].monthly_price));
    }
    setLoading(false);
  }, [roomId]);

  React.useEffect(() => {
    void loadData();
    const es = new EventSource("/api/realtime/stream");
    es.onmessage = (e) => {
      try {
        const evt = JSON.parse(e.data);
        if (evt.topic === "rooms" || evt.topic === "notifications") {
          void loadData();
        }
      } catch {
        // ignore
      }
    };
    return () => {
      es.close();
    };
  }, [loadData]);

  const handleBookingAction = async (id: string, status: "approved" | "rejected") => {
    const res = await fetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      toast({ title: "Gagal memproses pengajuan", type: "error" });
      return;
    }
    toast({
      title:
        status === "approved"
          ? "Pengajuan diterima! QR unik pembayaran otomatis dibagikan ke penyewa."
          : "Pengajuan ditolak",
      type: status === "approved" ? "success" : "info",
    });
    void loadData();
  };

  const handleAddTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/mitra/tenants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room_id: roomId,
          tenant_name: tenantName,
          tenant_whatsapp: tenantWa,
          check_in_date: checkInDate,
          next_due_date: nextDueDate || null,
          emergency_contact: emergencyContact,
          ktp_image_url: ktpImages[0]?.image_url ?? null,
          monthly_rent: Number(monthlyRent),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal menambah penghuni", description: data.error, type: "error" });
        return;
      }
      toast({ title: "Penghuni aktif ditambahkan", type: "success" });
      setModalOpen(false);
      setTenantName("");
      setTenantWa("");
      setEmergencyContact("");
      setKtpImages([]);
      void loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleEndContract = async (id: string) => {
    const res = await fetch("/api/mitra/tenants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "ended" }),
    });
    if (!res.ok) return;
    toast({ title: "Kontrak diakhiri & kamar ditandai tersedia", type: "info" });
    void loadData();
  };

  if (loading) {
    return <p className="text-sm text-zinc-500">Memuat data penghuni &amp; pengajuan sewa...</p>;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Penghuni Aktif &amp; Booking Sewa</h1>
          <p className="text-sm text-zinc-500">
            Kelola pengajuan sewa masuk, kontrak penghuni aktif, jatuh tempo, dan data KTP.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)} disabled={rooms.length === 0}>
          <Plus className="h-4 w-4" />
          Tambah Penghuni Aktif
        </Button>
      </div>

      {/* Incoming Bookings */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[#0F5BFF]" />
          Pengajuan Sewa Masuk ({bookings.filter((b) => b.status === "pending").length} menunggu)
        </h2>
        {bookings.length === 0 ? (
          <Card className="p-5 text-sm text-zinc-500">
            Belum ada pengajuan sewa langsung dari user.
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {bookings.map((b) => (
              <Card key={b.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-zinc-900">{b.applicant_name}</h3>
                      <Badge
                        variant={
                          b.status === "approved"
                            ? "success"
                            : b.status === "pending"
                            ? "warning"
                            : "outline"
                        }
                      >
                        {b.status === "approved"
                          ? "Diterima"
                          : b.status === "pending"
                          ? "Menunggu"
                          : b.status === "rejected"
                          ? "Ditolak"
                          : "Dibatalkan"}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {b.property_title} · <strong>{b.room_name}</strong>
                    </p>
                  </div>
                  <a
                    href={buildWhatsAppUrl(b.applicant_whatsapp, `Halo ${b.applicant_name}, mengenai pengajuan sewa ${b.room_name}.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-[#0F5BFF] hover:underline"
                  >
                    Chat WA
                  </a>
                </div>

                <div className="rounded-xl bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700 space-y-1">
                  <p>
                    Mulai masuk: <strong>{formatDateID(b.start_date)}</strong> · Durasi:{" "}
                    <strong>
                      {b.duration_count} {b.duration_type === "tahunan" ? "tahun" : "bulan"}
                    </strong>
                  </p>
                  {b.notes && <p className="text-zinc-500">Catatan: {b.notes}</p>}
                  {b.ktp_image_url && (
                    <a
                      href={b.ktp_image_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F5BFF] hover:underline pt-0.5"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Lihat Foto KTP Jaminan
                    </a>
                  )}
                </div>

                {b.status === "approved" && b.qr_token && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <a
                      href={buildWhatsAppUrl(
                        b.applicant_whatsapp,
                        `Halo ${b.applicant_name}, pengajuan sewa ${b.room_name} (${b.property_title}) sudah diterima! Silakan cek & bayar tagihan kamar kamu melalui link QR ini: ${typeof window !== "undefined" ? window.location.origin : ""}/tagihan/${b.qr_token}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Kirim Link QR ke WA Penyewa
                    </a>
                  </div>
                )}

                {b.status === "pending" && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button size="sm" onClick={() => void handleBookingAction(b.id, "approved")}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Terima &amp; Aktifkan
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleBookingAction(b.id, "rejected")}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Tolak
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Active Tenants */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-emerald-600" />
          Daftar Penghuni Aktif &amp; Kontrak Sewa
        </h2>
        {tenants.length === 0 ? (
          <EmptyState
            icon={<UserCheck className="h-6 w-6" />}
            title="Belum ada penghuni aktif"
            description="Tambahkan penghuni aktif secara manual atau terima pengajuan sewa masuk."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tenants.map((t) => (
              <Card key={t.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-zinc-900">{t.tenant_name}</h3>
                        <Badge variant={t.status === "active" ? "success" : "outline"}>
                          {t.status === "active" ? "Aktif" : "Selesai"}
                        </Badge>
                      </div>
                      <p className="text-xs text-zinc-500">
                        {t.property_title} · <strong>{t.room_name}</strong> ({formatRupiah(t.monthly_rent)}/bln)
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-zinc-600 pt-1">
                    <p>Masuk: <strong>{formatDateID(t.check_in_date)}</strong></p>
                    <p>
                      Jatuh tempo:{" "}
                      <strong>{t.next_due_date ? formatDateID(t.next_due_date) : "-"}</strong>
                    </p>
                    <p className="flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {t.tenant_whatsapp || "-"}
                    </p>
                    <p>Darurat: {t.emergency_contact || "-"}</p>
                  </div>

                  {t.ktp_image_url && (
                    <a
                      href={t.ktp_image_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F5BFF] hover:underline"
                    >
                      <FileText className="h-3.5 w-3.5" /> Lihat Foto KTP →
                    </a>
                  )}
                </div>

                {t.status === "active" && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3">
                    {t.tenant_whatsapp && (
                      <a
                        href={buildWhatsAppUrl(t.tenant_whatsapp, `Halo ${t.tenant_name}, pengingat sewa kamar ${t.room_name}.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
                      >
                        Chat WA
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleEndContract(t.id)}
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Akhiri Kontrak
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Add Active Tenant Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Penghuni Aktif"
      >
        <form onSubmit={handleAddTenant} className="space-y-4">
          <Select
            label="Kamar"
            value={roomId}
            onChange={(e) => {
              setRoomId(e.target.value);
              const found = rooms.find((r) => r.id === e.target.value);
              if (found) setMonthlyRent(String(found.monthly_price));
            }}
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
              required
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
            />
            <Input
              label="WhatsApp Penghuni"
              placeholder="08123456789"
              value={tenantWa}
              onChange={(e) => setTenantWa(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Tanggal Masuk"
              type="date"
              required
              value={checkInDate}
              onChange={(e) => setCheckInDate(e.target.value)}
            />
            <Input
              label="Jatuh Tempo Berikutnya"
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Kontak Darurat"
              placeholder="Ibu Budi (0812...)"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
            />
            <Input
              label="Tarif Sewa / Bulan (Rp)"
              type="number"
              required
              value={monthlyRent}
              onChange={(e) => setMonthlyRent(e.target.value)}
            />
          </div>

          {ownerId && (
            <ImageUploader
              bucket="ktp-private"
              folderPrefix={`${ownerId}/ktp`}
              images={ktpImages}
              onChange={setKtpImages}
              multiple={false}
              label="Foto KTP (Opsional)"
              helperText="Tersimpan privat & hanya bisa dilihat pemilik kos. Otomatis terhapus saat penghuni keluar."
            />
          )}

          <Button type="submit" className="w-full" isLoading={saving}>
            Simpan Penghuni Aktif
          </Button>
        </form>
      </Modal>
    </div>
  );
}
