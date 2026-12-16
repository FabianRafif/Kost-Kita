"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, Sparkles } from "lucide-react";
import { cn, formatDateID, formatRupiah } from "@/lib/utils";
import type { BillingCycle, Package, Subscription } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

export default function MitraLanggananPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [packages, setPackages] = React.useState<Package[]>([]);
  const [activeSub, setActiveSub] = React.useState<Subscription | null>(null);
  const [cycle, setCycle] = React.useState<BillingCycle>("monthly");
  const [loading, setLoading] = React.useState(true);
  const [submittingId, setSubmittingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/mitra/packages");
      if (!res.ok) return;
      const data = await res.json();
      setPackages((data.packages as Package[]) ?? []);
      setActiveSub((data.activeSubscription as Subscription) ?? null);
      setLoading(false);
    };
    void load();
  }, []);

  const handleSelectPackage = async (pkg: Package) => {
    setSubmittingId(pkg.id);
    try {
      const res = await fetch("/api/mitra/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          package_id: pkg.id,
          billing_cycle: cycle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          toast({
            title: "Invoice aktif sudah ada",
            description: "Mengarahkan ke halaman pembayaran untuk menyelesaikan invoice sebelumnya.",
            type: "info",
          });
          router.push("/mitra/pembayaran");
          return;
        }
        toast({ title: "Gagal membuat invoice", description: data.error, type: "error" });
        return;
      }

      toast({
        title: "Invoice QRIS dibuat",
        description: `Invoice ${data.payment.invoice_number} siap dibayar.`,
        type: "success",
      });
      router.push("/mitra/pembayaran");
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Paket Langganan Mitra</h1>
          <p className="text-sm text-zinc-500">
            Pilih paket sesuai jumlah kamar kos kamu. Pembayaran menggunakan QRIS resmi platform.
          </p>
        </div>

        {/* Billing Cycle Toggle */}
        <div className="inline-flex rounded-2xl border border-zinc-200 bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={cn(
              "rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
              cycle === "monthly" ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"
            )}
          >
            Bulanan
          </button>
          <button
            type="button"
            onClick={() => setCycle("yearly")}
            className={cn(
              "rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer",
              cycle === "yearly" ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"
            )}
          >
            Tahunan (Hemat 2 Bulan)
          </button>
        </div>
      </div>

      {activeSub && (
        <Card className="p-5 border-emerald-200 bg-emerald-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <span className="text-sm font-bold text-emerald-950">
                Langganan Aktif: Paket {activeSub.packages?.name}
              </span>
            </div>
            <p className="text-xs text-emerald-800 mt-1">
              Berlaku hingga {formatDateID(activeSub.end_date)} · Maks. {activeSub.packages?.max_rooms} kamar
            </p>
          </div>
          <Badge variant="success">Aktif</Badge>
        </Card>
      )}

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat daftar paket...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {packages.map((pkg) => {
            const price = cycle === "yearly" ? pkg.yearly_price : pkg.monthly_price;
            const isCurrent = activeSub?.package_id === pkg.id;
            return (
              <Card
                key={pkg.id}
                className={cn(
                  "p-6 flex flex-col justify-between",
                  pkg.code === "business" && "border-zinc-900 ring-1 ring-zinc-900"
                )}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-zinc-900">{pkg.name}</h2>
                    {pkg.code === "business" && <Badge variant="dark">Populer</Badge>}
                  </div>
                  <p className="text-xs text-zinc-500 min-h-[32px]">{pkg.description}</p>

                  <div>
                    <p className="text-2xl font-bold text-zinc-900">{formatRupiah(price)}</p>
                    <p className="text-xs text-zinc-500">
                      per {cycle === "yearly" ? "tahun" : "bulan"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-zinc-50 p-3 text-xs space-y-1 text-zinc-700">
                    <p>
                      Maks. <strong>{pkg.max_rooms} Kamar</strong>
                    </p>
                    <p>
                      Maks. <strong>{pkg.max_properties} Properti</strong>
                    </p>
                    <p>
                      Penyimpanan Foto: <strong>{pkg.storage_limit_mb} MB</strong>
                    </p>
                  </div>

                  <ul className="space-y-2 text-xs">
                    {(pkg.package_features ?? []).map((f) => (
                      <li
                        key={f.id}
                        className={cn(
                          "flex items-center gap-2",
                          f.is_enabled ? "text-zinc-800" : "text-zinc-400"
                        )}
                      >
                        {f.is_enabled ? (
                          <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                        )}
                        <span>{f.feature_label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Button
                  className="w-full mt-6"
                  variant={isCurrent ? "outline" : "primary"}
                  isLoading={submittingId === pkg.id}
                  onClick={() => handleSelectPackage(pkg)}
                >
                  {isCurrent ? "Perpanjang Paket" : "Pilih Paket"}
                </Button>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
