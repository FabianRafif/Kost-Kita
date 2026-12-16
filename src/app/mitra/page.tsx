import Link from "next/link";
import {
  Building2,
  DoorOpen,
  CheckCircle2,
  Eye,
  MessageCircle,
  CreditCard,
  AlertTriangle,
} from "lucide-react";
import { requireMitraOwner } from "@/lib/auth/session";
import { getMitraSubscriptionContext } from "@/lib/auth/mitra-data";
import { query } from "@/lib/db/mysql";
import { formatDateID } from "@/lib/utils";
import { getDaysRemaining } from "@/lib/domain/subscription";
import { Card, Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function MitraDashboardPage() {
  const ctx = await requireMitraOwner();
  const subCtx = await getMitraSubscriptionContext(ctx.owner.id);

  const [properties, rooms] = await Promise.all([
    query<{ id: string; view_count: number; whatsapp_clicks: number }>(
      "SELECT id, view_count, whatsapp_clicks FROM properties WHERE owner_id = ? AND deleted_at IS NULL",
      [ctx.owner.id]
    ),
    query<{ id: string; is_available: number }>(
      "SELECT id, is_available FROM rooms WHERE owner_id = ? AND deleted_at IS NULL",
      [ctx.owner.id]
    ),
  ]);

  const totalViews = properties.reduce((acc, p) => acc + Number(p.view_count ?? 0), 0);
  const totalWaClicks = properties.reduce((acc, p) => acc + Number(p.whatsapp_clicks ?? 0), 0);
  const availableRooms = rooms.filter((r) => Boolean(r.is_available)).length;
  const occupiedRooms = rooms.length - availableRooms;
  const remainingQuota = Math.max(0, subCtx.maxRooms - subCtx.roomCount);
  const daysLeft = getDaysRemaining(subCtx.subscription?.end_date);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Dashboard Mitra</h1>
          <p className="text-sm text-zinc-500">
            Ringkasan properti, kuota kamar, dan status langganan {ctx.owner.business_name}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/mitra/kamar">
            <Button size="sm">Kelola Kamar</Button>
          </Link>
          <Link href="/mitra/langganan">
            <Button size="sm" variant="outline">
              Paket Langganan
            </Button>
          </Link>
        </div>
      </div>

      {!subCtx.isActive ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-amber-900">
                Langganan Belum Aktif / Kedaluwarsa
              </h2>
              <p className="text-xs text-amber-800 mt-0.5">
                Properti dan halaman brand kamu tidak tampil di pencarian publik hingga langganan aktif. Data lama kamu tetap aman tersimpan.
              </p>
            </div>
          </div>
          <Link href="/mitra/langganan" className="shrink-0">
            <Button size="sm">Aktifkan Paket</Button>
          </Link>
        </div>
      ) : daysLeft <= 7 ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-medium text-amber-900">
            Langganan paket <strong>{subCtx.subscription?.packages?.name}</strong> berakhir dalam{" "}
            <strong>{daysLeft} hari</strong> ({formatDateID(subCtx.subscription?.end_date)}). Segera perpanjang agar properti tetap tayang.
          </p>
          <Link href="/mitra/langganan">
            <Button size="sm" variant="outline">
              Perpanjang
            </Button>
          </Link>
        </div>
      ) : null}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Total Properti</span>
            <Building2 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{subCtx.propertyCount}</p>
          <p className="mt-1 text-xs text-zinc-500">Maks. {subCtx.maxProperties} properti</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Total Kamar</span>
            <DoorOpen className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{subCtx.roomCount}</p>
          <p className="mt-1 text-xs text-zinc-500">
            {availableRooms} tersedia · {occupiedRooms} terisi
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Sisa Kuota Kamar</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{remainingQuota}</p>
          <p className="mt-1 text-xs text-zinc-500">
            Terpakai {subCtx.roomCount} / {subCtx.maxRooms} kamar
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-xs font-medium">Pengunjung & WA</span>
            <Eye className="h-4 w-4" />
          </div>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{totalViews}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-zinc-500">
            <MessageCircle className="h-3 w-3" /> {totalWaClicks} klik WhatsApp
          </p>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-900 text-white shrink-0">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-zinc-900">
                  Paket {subCtx.subscription?.packages?.name ?? "Belum Ada"}
                </h2>
                <Badge variant={subCtx.isActive ? "success" : "warning"}>
                  {subCtx.isActive ? "Aktif" : "Tidak Aktif"}
                </Badge>
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                Masa aktif:{" "}
                {subCtx.isActive
                  ? `${formatDateID(subCtx.subscription?.start_date)} — ${formatDateID(
                      subCtx.subscription?.end_date
                    )} (${daysLeft} hari lagi)`
                  : "Silakan pilih paket dan selesaikan pembayaran QRIS."}
              </p>
            </div>
          </div>

          <Link href="/mitra/pembayaran">
            <Button size="sm" variant="outline">
              Riwayat Pembayaran
            </Button>
          </Link>
        </div>

        {subCtx.maxRooms > 0 && (
          <div className="mt-5 space-y-1.5">
            <div className="flex justify-between text-xs font-medium text-zinc-600">
              <span>Penggunaan Kuota Kamar</span>
              <span>
                {subCtx.roomCount} / {subCtx.maxRooms} kamar
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
              <div
                className="h-full rounded-full bg-zinc-900 transition-all"
                style={{
                  width: `${Math.min(100, Math.round((subCtx.roomCount / subCtx.maxRooms) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
