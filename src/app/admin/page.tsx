import Link from "next/link";
import {
  Users,
  Building2,
  DoorOpen,
  CreditCard,
  Clock,
  TrendingUp,
} from "lucide-react";
import { query, queryOne } from "@/lib/db/mysql";
import { formatRupiah } from "@/lib/utils";
import { Card } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function AdminDashboardPage() {
  const [
    userRow,
    ownerRow,
    propRow,
    roomRow,
    activeSubRow,
    expiredSubRow,
    pendingPayRow,
    approvedPayments,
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
  ]);

  const now = new Date();
  const monthlyRevenue = approvedPayments
    .filter((p) => {
      const d = new Date(p.created_at);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((sum, p) => sum + Number(p.amount), 0);

  const annualRevenue = approvedPayments
    .filter((p) => new Date(p.created_at).getFullYear() === now.getFullYear())
    .reduce((sum, p) => sum + Number(p.amount), 0);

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
    </div>
  );
}
