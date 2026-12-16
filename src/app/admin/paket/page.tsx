"use client";

import * as React from "react";
import { Edit3 } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import type { Package, PackageFeature } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export default function AdminPaketPage() {
  const { toast } = useToast();
  const [packages, setPackages] = React.useState<Package[]>([]);
  const [editing, setEditing] = React.useState<Package | null>(null);
  const [name, setName] = React.useState("");
  const [maxRooms, setMaxRooms] = React.useState("");
  const [maxProperties, setMaxProperties] = React.useState("");
  const [storageMb, setStorageMb] = React.useState("");
  const [monthlyPrice, setMonthlyPrice] = React.useState("");
  const [yearlyPrice, setYearlyPrice] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [features, setFeatures] = React.useState<PackageFeature[]>([]);
  const [saving, setSaving] = React.useState(false);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/packages");
    if (!res.ok) return;
    const data = await res.json();
    setPackages((data.packages as Package[]) ?? []);
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const openEdit = (pkg: Package) => {
    setEditing(pkg);
    setName(pkg.name);
    setMaxRooms(String(pkg.max_rooms));
    setMaxProperties(String(pkg.max_properties));
    setStorageMb(String(pkg.storage_limit_mb));
    setMonthlyPrice(String(pkg.monthly_price));
    setYearlyPrice(String(pkg.yearly_price));
    setIsActive(pkg.is_active);
    setFeatures(pkg.package_features ?? []);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/packages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          name,
          max_rooms: Number(maxRooms),
          max_properties: Number(maxProperties),
          storage_limit_mb: Number(storageMb),
          monthly_price: Number(monthlyPrice),
          yearly_price: Number(yearlyPrice),
          is_active: isActive,
          features,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: "Gagal memperbarui paket", description: err.error, type: "error" });
        return;
      }

      toast({ title: "Paket diperbarui", type: "success" });
      setEditing(null);
      void load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Manajemen Paket Langganan</h1>
        <p className="text-sm text-zinc-500">
          Atur harga, kuota kamar, kuota properti, batas penyimpanan, dan fitur terkunci per paket.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {packages.map((pkg) => (
          <Card key={pkg.id} className="p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-zinc-900">{pkg.name}</h2>
                  <Badge variant={pkg.is_active ? "success" : "danger"}>
                    {pkg.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
                <p className="text-xs text-zinc-500 mt-0.5">{pkg.description}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => openEdit(pkg)} className="gap-1.5">
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-zinc-50 p-4 text-xs">
              <div>
                <p className="text-zinc-500">Harga Bulanan</p>
                <p className="font-bold text-zinc-900 text-sm">{formatRupiah(pkg.monthly_price)}</p>
              </div>
              <div>
                <p className="text-zinc-500">Harga Tahunan</p>
                <p className="font-bold text-zinc-900 text-sm">{formatRupiah(pkg.yearly_price)}</p>
              </div>
              <div>
                <p className="text-zinc-500">Kuota Kamar</p>
                <p className="font-bold text-zinc-900">{pkg.max_rooms} kamar</p>
              </div>
              <div>
                <p className="text-zinc-500">Kuota Properti & Storage</p>
                <p className="font-bold text-zinc-900">
                  {pkg.max_properties} properti · {pkg.storage_limit_mb} MB
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Paket ${editing?.name ?? ""}`}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input label="Nama Paket" required value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Harga Bulanan (Rp)"
              type="number"
              required
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
            />
            <Input
              label="Harga Tahunan (Rp)"
              type="number"
              required
              value={yearlyPrice}
              onChange={(e) => setYearlyPrice(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Maks. Kamar"
              type="number"
              required
              value={maxRooms}
              onChange={(e) => setMaxRooms(e.target.value)}
            />
            <Input
              label="Maks. Properti"
              type="number"
              required
              value={maxProperties}
              onChange={(e) => setMaxProperties(e.target.value)}
            />
            <Input
              label="Storage (MB)"
              type="number"
              required
              value={storageMb}
              onChange={(e) => setStorageMb(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-zinc-800 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Paket Aktif & Dapat Dipilih Mitra
          </label>

          {features.length > 0 && (
            <div className="space-y-2 border-t border-zinc-100 pt-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Hak Akses Fitur Paket
              </p>
              <div className="space-y-2">
                {features.map((f) => (
                  <label key={f.id} className="flex items-center gap-2 text-sm text-zinc-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={f.is_enabled}
                      onChange={(e) =>
                        setFeatures((prev) =>
                          prev.map((item) =>
                            item.id === f.id ? { ...item, is_enabled: e.target.checked } : item
                          )
                        )
                      }
                      className="h-4 w-4 rounded"
                    />
                    <span>{f.feature_label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <Button type="submit" className="w-full" isLoading={saving}>
            Simpan Paket
          </Button>
        </form>
      </Modal>
    </div>
  );
}
