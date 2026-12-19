"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { LogOut, User, Calendar, Building2, XCircle, QrCode, ExternalLink, MessageSquareWarning } from "lucide-react";
import { formatDateID, formatRupiah } from "@/lib/utils";
import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

interface UserBookingRow {
  id: string;
  property_title: string;
  property_slug: string;
  property_city: string;
  room_name: string;
  monthly_price: number;
  qr_token: string | null;
  business_name: string;
  start_date: string;
  duration_type: "bulanan" | "tahunan";
  duration_count: number;
  status: "pending" | "approved" | "rejected" | "cancelled";
}

interface UserComplaintRow {
  id: string;
  property_title: string;
  property_slug: string;
  room_name: string | null;
  room_label: string;
  category: string;
  title: string;
  description: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  mitra_reply: string | null;
  created_at: string;
}

export default function ProfilPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [fullName, setFullName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [city, setCity] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<string>("public");
  const [bookings, setBookings] = React.useState<UserBookingRow[]>([]);
  const [complaints, setComplaints] = React.useState<UserComplaintRow[]>([]);
  const [qrImages, setQrImages] = React.useState<Record<string, string>>({});
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const loadBookings = React.useCallback(async () => {
    const bRes = await fetch("/api/bookings");
    if (bRes.ok) {
      const bData = await bRes.json();
      const list: UserBookingRow[] = bData.bookings ?? [];
      setBookings(list);
      const qrs: Record<string, string> = {};
      for (const b of list) {
        if (b.status === "approved" && b.qr_token) {
          qrs[b.id] = await QRCode.toDataURL(`${window.location.origin}/tagihan/${b.qr_token}`, {
            width: 220,
            margin: 1,
          });
        }
      }
      setQrImages(qrs);
    }
  }, []);

  React.useEffect(() => {
    const load = async () => {
      try {
        let res = await fetch("/api/auth/me");
        if (!res.ok && res.status !== 401) {
          await new Promise((r) => setTimeout(r, 300));
          res = await fetch("/api/auth/me");
        }
        if (res.status === 401) {
          router.push("/login?next=/profil");
          return;
        }
        if (!res.ok) {
          setLoading(false);
          toast({
            title: "Koneksi lambat",
            description: "Gagal memuat data profil, silakan tarik untuk refresh.",
            type: "error",
          });
          return;
        }
        const data = await res.json();
        const user = data.user;
        setEmail(user?.email ?? "");
        setRole(user?.role ?? "public");
        if (user?.profile) {
          setFullName(user.profile.full_name ?? "");
          setPhone(user.profile.phone ?? "");
          setCity(user.profile.city ?? "");
        }
        await loadBookings();
        const cRes = await fetch("/api/complaints");
        if (cRes.ok) {
          const cData = await cRes.json();
          setComplaints(cData.complaints ?? []);
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [router, loadBookings, toast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, phone, city }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan", type: "error" });
        return;
      }
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            "kostkita_profile_cache",
            JSON.stringify({ fullName: fullName.trim(), phone: phone.trim() })
          );
          window.dispatchEvent(
            new CustomEvent("kostkita:profile-updated", {
              detail: { fullName: fullName.trim(), phone: phone.trim() },
            })
          );
        } catch {
          // Ignore
        }
      }
      toast({ title: "Profil diperbarui", type: "success" });
    } finally {
      setSaving(false);
    }
  };

  const handleCancelBooking = async (id: string) => {
    const res = await fetch("/api/bookings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "cancelled" }),
    });
    if (!res.ok) return;
    toast({ title: "Pengajuan sewa dibatalkan", type: "info" });
    void loadBookings();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-28">
      <MarketplaceNav userRole={role} isLoggedIn />
      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Profile Card */}
        <div className="lg:col-span-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0F5BFF] text-white">
                <User className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">Profil Akun</h1>
                <p className="text-xs text-slate-500">{email}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleLogout} className="gap-1.5">
              <LogOut className="h-4 w-4" />
              Keluar
            </Button>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500">Memuat profil...</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <Input
                label="Nama Lengkap"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                label="Nomor WhatsApp"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                label="Kota"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <Button type="submit" className="w-full" isLoading={saving}>
                Simpan Profil
              </Button>
            </form>
          )}
        </div>

        {/* User Booking Schedule & Calendar */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#0F5BFF]" />
                Kalender &amp; Pengajuan Sewa Saya
              </h2>
              <p className="text-xs text-slate-500">
                Jadwal tanggal mulai masuk kos dan status persetujuan pemilik.
              </p>
            </div>
          </div>

          {bookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center space-y-2">
              <Building2 className="h-6 w-6 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700">Belum ada pengajuan sewa</p>
              <p className="text-xs text-slate-500">
                Buka halaman detail kos lalu klik &ldquo;Ajukan Sewa Kamar&rdquo; untuk memilih tanggal masuk.
              </p>
              <Link href="/">
                <Button size="sm" variant="outline" className="mt-2">
                  Cari Kos Sekarang
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/kos/${b.property_slug}`}
                        className="text-sm font-bold text-slate-900 hover:text-[#0F5BFF]"
                      >
                        {b.property_title}
                      </Link>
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
                          ? "Menunggu Konfirmasi"
                          : b.status === "rejected"
                          ? "Ditolak"
                          : "Dibatalkan"}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-600">
                      Kamar: <strong>{b.room_name}</strong> · {formatRupiah(b.monthly_price)}/bln
                    </p>
                    <p className="text-xs font-semibold text-[#0F5BFF]">
                      Jadwal Masuk: {formatDateID(b.start_date)} ({b.duration_count}{" "}
                      {b.duration_type === "tahunan" ? "tahun" : "bulan"})
                    </p>
                  </div>

                  {b.status === "pending" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void handleCancelBooking(b.id)}
                      className="shrink-0"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Batalkan
                    </Button>
                  )}

                  {b.status === "approved" && b.qr_token && (
                    <div className="flex items-center gap-3 shrink-0 rounded-2xl border border-blue-100 bg-white p-2.5">
                      {qrImages[b.id] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={qrImages[b.id]}
                          alt={`QR ${b.room_name}`}
                          className="h-16 w-16 rounded-lg border border-slate-100"
                        />
                      )}
                      <div className="space-y-1">
                        <p className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                          <QrCode className="h-3 w-3 text-[#0F5BFF]" />
                          QR Pembayaran Kamar
                        </p>
                        <Link
                          href={`/tagihan/${b.qr_token}`}
                          className="inline-flex items-center gap-1 rounded-full bg-[#0F5BFF] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0B49D1]"
                        >
                          Buka Tagihan QR
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Riwayat Komplain ke Pemilik Kos */}
        <div className="lg:col-span-12 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MessageSquareWarning className="h-4 w-4 text-amber-600" />
              Riwayat Komplain ke Pemilik Kos ({complaints.length})
            </h2>
          </div>

          {complaints.length === 0 ? (
            <p className="text-sm text-slate-500">
              Belum ada komplain yang dikirim. Kamu bisa mengirim komplain langsung dari halaman detail kos.
            </p>
          ) : (
            <div className="space-y-3">
              {complaints.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/kos/${c.property_slug}`}
                        className="text-sm font-bold text-slate-900 hover:text-[#0F5BFF]"
                      >
                        {c.property_title}
                      </Link>
                      <Badge variant="outline">{c.category}</Badge>
                      {(c.room_name || c.room_label) && (
                        <span className="text-xs text-slate-500">
                          · {c.room_name || c.room_label}
                        </span>
                      )}
                    </div>
                    <Badge
                      variant={
                        c.status === "resolved" || c.status === "closed"
                          ? "success"
                          : c.status === "in_progress"
                          ? "warning"
                          : "outline"
                      }
                    >
                      {c.status === "open"
                        ? "Menunggu"
                        : c.status === "in_progress"
                        ? "Diproses"
                        : "Selesai"}
                    </Badge>
                  </div>
                  <p className="text-sm font-semibold text-slate-800">{c.title}</p>
                  <p className="text-xs text-slate-600">{c.description}</p>
                  {c.mitra_reply && (
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                      <span className="font-bold">Balasan Pemilik Kos: </span>
                      {c.mitra_reply}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-400">
                    Dikirim: {formatDateID(c.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
