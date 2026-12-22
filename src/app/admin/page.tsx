import Link from "next/link";
import {
  Users,
  Building2,
  DoorOpen,
  CreditCard,
  Clock,
  TrendingUp,
  MapPin,
  Calendar,
  BarChart3,
} from "lucide-react";
import { query, queryOne } from "@/lib/db/mysql";
import { requireRole } from "@/lib/auth/session";
import { formatDateID, formatRupiah } from "@/lib/utils";
import { Card, Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DemoModeToggle } from "@/components/admin/demo-mode-toggle";

export default async function AdminDashboardPage() {
  const ctx = await requireRole(["super_admin", "mitra_admin"]);
  const isMitraAdmin = ctx.role === "mitra_admin";

  const [
    userRow,
    ownerRow,
    propRow,
    roomRow,
    activeSubRow,
    expiredSubRow,
    pendingPayRow,
    approvedPayments,
    mitraList,
    topCities,
    recentBookings,
    openReportsRow,
  ] = await Promise.all([
    queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM profiles"),
    queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM owners"),
    queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM properties WHERE deleted_at IS NULL"),
    queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM rooms WHERE deleted_at IS NULL"),
    queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM subscriptions WHERE subscription_status = 'active'"
    ),
    queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM subscriptions WHERE subscription_status = 'expired'"
    ),
    queryOne<{ total: number }>(
      "SELECT COUNT(*) AS total FROM payments WHERE status = 'waiting_verification'"
    ),
    query<{ amount: number; created_at: string }>(
      "SELECT amount, created_at FROM payments WHERE status = 'approved'"
    ),
    query<{ created_at: string }>("SELECT created_at FROM owners"),
    query<{ city: string; total_props: number; total_views: number }>(
      `SELECT city, COUNT(*) AS total_props, COALESCE(SUM(view_count), 0) AS total_views
       FROM properties
       WHERE deleted_at IS NULL AND city <> ''
       GROUP BY city
       ORDER BY total_views DESC, total_props DESC
       LIMIT 5`
    ),
    query<{
      id: string;
      applicant_name: string;
      start_date: string;
      duration_type: string;
      duration_count: number;
      status: string;
      property_title: string;
      room_name: string;
      business_name: string;
    }>(
      `SELECT b.id, b.applicant_name, b.start_date, b.duration_type, b.duration_count, b.status,
              p.title AS property_title, r.name AS room_name, o.business_name
       FROM room_bookings b
       JOIN properties p ON p.id = b.property_id
       JOIN rooms r ON r.id = b.room_id
       JOIN owners o ON o.id = b.owner_id
       ORDER BY b.start_date ASC, b.created_at DESC
       LIMIT 6`
    ),
    queryOne<{ total: number }>("SELECT COUNT(*) AS total FROM property_reports WHERE status = 'open'"),
  ]);

  const now = new Date();
  const months: { label: string; year: number; month: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      label: d.toLocaleDateString("id-ID", { month: "short" }),
      year: d.getFullYear(),
      month: d.getMonth(),
    });
  }

  const revenueSeries = months.map((m) => ({
    label: m.label,
    value: approvedPayments
      .filter((p) => {
        const d = new Date(p.created_at);
        return d.getMonth() === m.month && d.getFullYear() === m.year;
      })
      .reduce((s, p) => s + Number(p.amount), 0),
  }));
  const maxRev = Math.max(1, ...revenueSeries.map((r) => r.value));

  const mitraSeries = months.map((m) => ({
    label: m.label,
    value: mitraList.filter((o) => {
      const d = new Date(o.created_at);
      return d.getMonth() === m.month && d.getFullYear() === m.year;
    }).length,
  }));
  const maxMitra = Math.max(1, ...mitraSeries.map((r) => r.value));
  const maxCityViews = Math.max(1, ...topCities.map((c) => Number(c.total_views)));
  const monthlyRevenue = approvedPayments
    .filter((p) => {
      const d = new Date(p.created_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const annualRevenue = approvedPayments
    .filter((p) => new Date(p.created_at).getFullYear() === now.getFullYear())
    .reduce((sum, p) => sum + Number(p.amount), 0);

  if (isMitraAdmin) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Panel Admin Fasilitator Mitra</h1>
            <p className="text-sm text-zinc-500">
              Bantu mitra menginput foto kos, mencatat fasilitas, alamat lengkap, dan mengelola data kamar.
            </p>
          </div>
          <Link href="/admin/fasilitasi">
            <Button size="sm">Buka Fasilitasi Mitra</Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Mitra Terdaftar</span>
              <Users className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(ownerRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Pemilik kos aktif di platform</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Properti Kos</span>
              <Building2 className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(propRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Siap dibantu &amp; dikelola</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Kamar</span>
              <DoorOpen className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(roomRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Kamar terdaftar seluruh mitra</p>
          </Card>
        </div>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-zinc-900">Akses Cepat Fasilitator</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/fasilitasi">
              <Button size="sm">Input Gambar, Fasilitas &amp; Alamat Mitra</Button>
            </Link>
            <Link href="/admin/mitra">
              <Button size="sm" variant="outline">Lihat Daftar Mitra</Button>
            </Link>
            <Link href="/admin/properti">
              <Button size="sm" variant="outline">Lihat Properti Mitra</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Dashboard Super Admin</h1>
          <p className="text-sm text-zinc-500">
            Ringkasan platform KostKita SaaS, mitra, langganan, dan verifikasi QRIS.
          </p>
        </div>
        <Link href="/admin/pembayaran">
          <Button size="sm">Verifikasi Pembayaran ({Number(pendingPayRow?.total ?? 0)})</Button>
        </Link>
      </div>

      <DemoModeToggle />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Total Pengguna</span>
            <Users className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(userRow?.total ?? 0)}</p>
          <p className="mt-1 text-xs text-zinc-500">
            {Number(ownerRow?.total ?? 0)} Mitra pemilik kos
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Properti & Kamar</span>
            <Building2 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(propRow?.total ?? 0)}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-zinc-500">
            <DoorOpen className="h-3.5 w-3.5" /> {Number(roomRow?.total ?? 0)} kamar terdaftar
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Langganan Aktif</span>
            <CreditCard className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            {Number(activeSubRow?.total ?? 0)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {Number(expiredSubRow?.total ?? 0)} kedaluwarsa
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Menunggu Verifikasi</span>
            <Clock className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">
            {Number(pendingPayRow?.total ?? 0)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">Pembayaran QRIS</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Pendapatan Bulan Ini
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-zinc-900">{formatRupiah(monthlyRevenue)}</p>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Pendapatan Tahun Ini
            </span>
            <TrendingUp className="h-4 w-4 text-zinc-900" />
          </div>
          <p className="mt-2 text-3xl font-bold text-zinc-900">{formatRupiah(annualRevenue)}</p>
        </Card>
      </div>

      {/* Growth Charts & Top Cities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Revenue Trend */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#0F5BFF]" />
              Pendapatan 6 Bulan Terakhir
            </h2>
          </div>
          <div className="flex items-end justify-between gap-2 h-36 pt-4">
            {revenueSeries.map((pt) => {
              const pct = Math.max(8, Math.round((pt.value / maxRev) * 100));
              if (isMitraAdmin) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Panel Admin Fasilitator Mitra</h1>
            <p className="text-sm text-zinc-500">
              Bantu mitra menginput foto kos, mencatat fasilitas, alamat lengkap, dan mengelola data kamar.
            </p>
          </div>
          <Link href="/admin/fasilitasi">
            <Button size="sm">Buka Fasilitasi Mitra</Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Mitra Terdaftar</span>
              <Users className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(ownerRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Pemilik kos aktif di platform</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Properti Kos</span>
              <Building2 className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(propRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Siap dibantu &amp; dikelola</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Kamar</span>
              <DoorOpen className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(roomRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Kamar terdaftar seluruh mitra</p>
          </Card>
        </div>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-zinc-900">Akses Cepat Fasilitator</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/fasilitasi">
              <Button size="sm">Input Gambar, Fasilitas &amp; Alamat Mitra</Button>
            </Link>
            <Link href="/admin/mitra">
              <Button size="sm" variant="outline">Lihat Daftar Mitra</Button>
            </Link>
            <Link href="/admin/properti">
              <Button size="sm" variant="outline">Lihat Properti Mitra</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
                <div key={pt.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-semibold text-zinc-500">
                    {pt.value > 0 ? `${Math.round(pt.value / 1000)}rb` : "0"}
                  </span>
                  <div
                    className="w-full max-w-[32px] rounded-t-lg bg-[#0F5BFF] transition-all"
                    style={{ height: `${pt.value > 0 ? pct : 6}%` }}
                    title={formatRupiah(pt.value)}
                  />
                  <span className="text-[11px] font-medium text-zinc-600">{pt.label}</span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Mitra Growth */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-600" />
              Pertumbuhan Mitra Baru
            </h2>
          </div>
          <div className="flex items-end justify-between gap-2 h-36 pt-4">
            {mitraSeries.map((pt) => {
              const pct = Math.max(8, Math.round((pt.value / maxMitra) * 100));
              if (isMitraAdmin) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Panel Admin Fasilitator Mitra</h1>
            <p className="text-sm text-zinc-500">
              Bantu mitra menginput foto kos, mencatat fasilitas, alamat lengkap, dan mengelola data kamar.
            </p>
          </div>
          <Link href="/admin/fasilitasi">
            <Button size="sm">Buka Fasilitasi Mitra</Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Mitra Terdaftar</span>
              <Users className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(ownerRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Pemilik kos aktif di platform</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Properti Kos</span>
              <Building2 className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(propRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Siap dibantu &amp; dikelola</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Kamar</span>
              <DoorOpen className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(roomRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Kamar terdaftar seluruh mitra</p>
          </Card>
        </div>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-zinc-900">Akses Cepat Fasilitator</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/fasilitasi">
              <Button size="sm">Input Gambar, Fasilitas &amp; Alamat Mitra</Button>
            </Link>
            <Link href="/admin/mitra">
              <Button size="sm" variant="outline">Lihat Daftar Mitra</Button>
            </Link>
            <Link href="/admin/properti">
              <Button size="sm" variant="outline">Lihat Properti Mitra</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
                <div key={pt.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-semibold text-zinc-500">{pt.value}</span>
                  <div
                    className="w-full max-w-[32px] rounded-t-lg bg-emerald-500 transition-all"
                    style={{ height: `${pt.value > 0 ? pct : 6}%` }}
                  />
                  <span className="text-[11px] font-medium text-zinc-600">{pt.label}</span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Top Cities */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-[#0F5BFF]" />
              Kota Terpopuler
            </h2>
            <Link href="/admin/laporan" className="text-xs font-semibold text-red-600 hover:underline">
              Laporan ({Number(openReportsRow?.total ?? 0)})
            </Link>
          </div>
          <div className="space-y-3">
            {topCities.length === 0 ? (
              <p className="text-xs text-zinc-400">Belum ada data kota.</p>
            ) : (
              topCities.map((c) => {
                const widthPct = Math.max(10, Math.round((Number(c.total_views) / maxCityViews) * 100));
                if (isMitraAdmin) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Panel Admin Fasilitator Mitra</h1>
            <p className="text-sm text-zinc-500">
              Bantu mitra menginput foto kos, mencatat fasilitas, alamat lengkap, dan mengelola data kamar.
            </p>
          </div>
          <Link href="/admin/fasilitasi">
            <Button size="sm">Buka Fasilitasi Mitra</Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Mitra Terdaftar</span>
              <Users className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(ownerRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Pemilik kos aktif di platform</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Properti Kos</span>
              <Building2 className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(propRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Siap dibantu &amp; dikelola</p>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between text-zinc-500">
              <span className="text-xs font-medium">Total Kamar</span>
              <DoorOpen className="h-4 w-4" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{Number(roomRow?.total ?? 0)}</p>
            <p className="mt-1 text-xs text-zinc-500">Kamar terdaftar seluruh mitra</p>
          </Card>
        </div>

        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-zinc-900">Akses Cepat Fasilitator</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/fasilitasi">
              <Button size="sm">Input Gambar, Fasilitas &amp; Alamat Mitra</Button>
            </Link>
            <Link href="/admin/mitra">
              <Button size="sm" variant="outline">Lihat Daftar Mitra</Button>
            </Link>
            <Link href="/admin/properti">
              <Button size="sm" variant="outline">Lihat Properti Mitra</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
                  <div key={c.city} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-zinc-800">{c.city}</span>
                      <span className="text-zinc-500">
                        {c.total_props} kos · {c.total_views} views
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0F5BFF]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Booking Calendar (Jadwal Masuk Kos) */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#0F5BFF]" />
              Kalender Booking &amp; Jadwal Masuk Kos
            </h2>
            <p className="text-xs text-zinc-500">
              Pantau jadwal masuk dari pengajuan sewa langsung oleh user di seluruh kos mitra.
            </p>
          </div>
        </div>

        {recentBookings.length === 0 ? (
          <p className="text-xs text-zinc-500">Belum ada pengajuan sewa kamar.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentBookings.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F5BFF]">
                    {formatDateID(b.start_date)}
                  </span>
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
                      : b.status}
                  </Badge>
                </div>
                <p className="text-sm font-bold text-zinc-900">{b.applicant_name}</p>
                <p className="text-xs text-zinc-600">
                  {b.property_title} · {b.room_name}
                </p>
                <p className="text-[11px] text-zinc-500">
                  Mitra: {b.business_name} · {b.duration_count}{" "}
                  {b.duration_type === "tahunan" ? "tahun" : "bulan"}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
