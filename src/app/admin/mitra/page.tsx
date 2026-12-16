"use client";

import * as React from "react";
import { ShieldAlert, ShieldCheck, Search, Crown, Eye, Landmark } from "lucide-react";
import { formatDateID } from "@/lib/utils";
import type { Owner, Package } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface OwnerRow extends Owner {
  property_count?: number;
  room_count?: number;
  profiles?: { full_name: string; email: string };
  subscriptions?: {
    package_id?: string | null;
    subscription_status: string;
    end_date: string | null;
    packages?: { name: string };
  }[];
}

export default function AdminMitraPage() {
  const { toast } = useToast();
  const [owners, setOwners] = React.useState<OwnerRow[]>([]);
  const [packages, setPackages] = React.useState<Package[]>([]);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [loading, setLoading] = React.useState(true);

  // Assign Package Modal
  const [pkgModalOwner, setPkgModalOwner] = React.useState<OwnerRow | null>(null);
  const [selectedPkgId, setSelectedPkgId] = React.useState("");
  const [billingCycle, setBillingCycle] = React.useState<"monthly" | "yearly">("monthly");
  const [savingPkg, setSavingPkg] = React.useState(false);

  // Detail Modal
  const [detailOwner, setDetailOwner] = React.useState<OwnerRow | null>(null);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/mitra");
    if (!res.ok) return;
    const data = await res.json();
    setOwners((data.owners as OwnerRow[]) ?? []);
    const pkgList = (data.packages as Package[]) ?? [];
    setPackages(pkgList);
    if (pkgList.length > 0 && !selectedPkgId) {
      setSelectedPkgId(pkgList[0].id);
    }
    setLoading(false);
  }, [selectedPkgId]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const toggleSuspend = async (owner: OwnerRow) => {
    const nextStatus = owner.status === "active" ? "suspended" : "active";
    const res = await fetch("/api/admin/mitra", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: owner.id,
        status: nextStatus,
        suspended_reason: nextStatus === "suspended" ? "Ditangguhkan oleh Super Admin" : null,
      }),
    });
    if (!res.ok) {
      toast({ title: "Gagal memperbarui status", type: "error" });
      return;
    }
    toast({
      title: nextStatus === "suspended" ? "Mitra ditangguhkan" : "Mitra diaktifkan kembali",
      type: "info",
    });
    void load();
  };

  const handleAssignPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgModalOwner) return;
    setSavingPkg(true);
    try {
      const res = await fetch("/api/admin/mitra", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign_package",
          id: pkgModalOwner.id,
          package_id: selectedPkgId,
          billing_cycle: billingCycle,
        }),
      });
      if (!res.ok) {
        toast({ title: "Gagal mengaktifkan paket", type: "error" });
        return;
      }
      toast({
        title: `Paket mitra ${pkgModalOwner.business_name} diaktifkan`,
        type: "success",
      });
      setPkgModalOwner(null);
      void load();
    } finally {
      setSavingPkg(false);
    }
  };

  const filtered = owners.filter((o) => {
    if (statusFilter !== "all" && o.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      o.business_name.toLowerCase().includes(q) ||
      (o.profiles?.email ?? "").toLowerCase().includes(q) ||
      (o.city ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Manajemen Mitra Pemilik Kos</h1>
          <p className="text-sm text-zinc-500">
            Pantau seluruh mitra, atur paket langganan, lihat detail usaha, dan kelola status akun.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <Input
              placeholder="Cari usaha, email, kota..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="w-full sm:w-40 shrink-0">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="suspended">Ditangguhkan</option>
            </Select>
          </div>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat data mitra...</p>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="p-4">Usaha / Mitra</th>
                  <th className="p-4">Kontak</th>
                  <th className="p-4">Properti &amp; Kamar</th>
                  <th className="p-4">Langganan</th>
                  <th className="p-4">Status Akun</th>
                  <th className="p-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((o) => {
                  const activeSub = o.subscriptions?.find(
                    (s) => s.subscription_status === "active"
                  );
                  return (
                    <tr key={o.id}>
                      <td className="p-4">
                        <p className="font-bold text-zinc-900">{o.business_name}</p>
                        <p className="text-xs text-zinc-500">
                          {o.profiles?.full_name} · {o.city || "-"}
                        </p>
                      </td>
                      <td className="p-4 text-xs text-zinc-600">
                        <p>{o.profiles?.email}</p>
                        <p>{o.whatsapp_number || "-"}</p>
                      </td>
                      <td className="p-4 text-xs text-zinc-700">
                        <p className="font-semibold">{o.property_count ?? 0} properti</p>
                        <p className="text-zinc-500">{o.room_count ?? 0} kamar</p>
                      </td>
                      <td className="p-4 text-xs">
                        {activeSub ? (
                          <div>
                            <Badge variant="success">{activeSub.packages?.name}</Badge>
                            <p className="mt-1 text-zinc-500">
                              s.d. {activeSub.end_date ? formatDateID(activeSub.end_date) : "-"}
                            </p>
                          </div>
                        ) : (
                          <Badge variant="outline">Belum Aktif</Badge>
                        )}
                      </td>
                      <td className="p-4">
                        <Badge variant={o.status === "active" ? "success" : "danger"}>
                          {o.status === "active" ? "Aktif" : "Ditangguhkan"}
                        </Badge>
                      </td>
                      <td className="p-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Detail Mitra"
                            onClick={() => setDetailOwner(o)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setPkgModalOwner(o);
                              if (activeSub?.package_id) setSelectedPkgId(activeSub.package_id);
                            }}
                          >
                            <Crown className="h-3.5 w-3.5" />
                            Atur Paket
                          </Button>
                          <Button
                            size="sm"
                            variant={o.status === "active" ? "danger" : "outline"}
                            onClick={() => void toggleSuspend(o)}
                          >
                            {o.status === "active" ? (
                              <>
                                <ShieldAlert className="h-3.5 w-3.5" />
                                Suspend
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Aktifkan
                              </>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-sm text-zinc-500">
                      Tidak ada mitra yang sesuai filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Assign Package Modal */}
      <Modal
        open={Boolean(pkgModalOwner)}
        onClose={() => setPkgModalOwner(null)}
        title={`Atur Paket: ${pkgModalOwner?.business_name ?? ""}`}
        description="Aktifkan atau upgrade paket langganan mitra secara langsung."
      >
        <form onSubmit={handleAssignPackage} className="space-y-4">
          <Select
            label="Pilih Paket"
            value={selectedPkgId}
            onChange={(e) => setSelectedPkgId(e.target.value)}
          >
            {packages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (Maks. {p.max_rooms} kamar / {p.max_properties} properti)
              </option>
            ))}
          </Select>
          <Select
            label="Durasi Langganan"
            value={billingCycle}
            onChange={(e) => setBillingCycle(e.target.value as "monthly" | "yearly")}
          >
            <option value="monthly">Bulanan (30 hari)</option>
            <option value="yearly">Tahunan (365 hari)</option>
          </Select>
          <Button type="submit" className="w-full" isLoading={savingPkg}>
            Aktifkan Paket Sekarang
          </Button>
        </form>
      </Modal>

      {/* Owner Detail Modal */}
      <Modal
        open={Boolean(detailOwner)}
        onClose={() => setDetailOwner(null)}
        title={`Detail Mitra: ${detailOwner?.business_name ?? ""}`}
      >
        {detailOwner && (
          <div className="space-y-3 text-sm">
            <div className="rounded-2xl bg-zinc-50 p-4 space-y-1.5">
              <p><span className="text-zinc-500">Pemilik:</span> <strong>{detailOwner.profiles?.full_name}</strong></p>
              <p><span className="text-zinc-500">Email:</span> {detailOwner.profiles?.email}</p>
              <p><span className="text-zinc-500">WhatsApp:</span> {detailOwner.whatsapp_number || "-"}</p>
              <p><span className="text-zinc-500">Alamat:</span> {detailOwner.address || "-"}, {detailOwner.city || "-"}</p>
              <p><span className="text-zinc-500">Properti / Kamar:</span> {detailOwner.property_count ?? 0} properti · {detailOwner.room_count ?? 0} kamar</p>
            </div>
            <div className="rounded-2xl border border-zinc-200 p-4 space-y-1">
              <p className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
                <Landmark className="h-3.5 w-3.5" /> Rekening Bank Mitra
              </p>
              {detailOwner.bank_account_number ? (
                <p className="font-semibold text-zinc-900">
                  {detailOwner.bank_name} · {detailOwner.bank_account_number} (a.n. {detailOwner.bank_account_holder || detailOwner.business_name})
                </p>
              ) : (
                <p className="text-xs text-zinc-400">Belum diatur oleh mitra.</p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
