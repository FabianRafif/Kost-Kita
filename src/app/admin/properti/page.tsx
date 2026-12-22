"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, Eye, EyeOff, Trash2, ExternalLink, Search, BadgeCheck } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { DemoModeToggle } from "@/components/admin/demo-mode-toggle";

interface AdminPropertyRow {
  id: string;
  title: string;
  slug: string;
  kost_type: string;
  city: string;
  district: string;
  min_price: number;
  total_rooms: number;
  available_rooms: number;
  is_published: boolean;
  is_verified?: boolean;
  is_demo?: boolean;
  view_count: number;
  business_name: string;
  owner_email: string;
}

export default function AdminPropertiPage() {
  const { toast } = useToast();
  const [properties, setProperties] = React.useState<AdminPropertyRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [demoFilter, setDemoFilter] = React.useState<"all" | "mitra" | "demo">("all");
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/properties");
    if (!res.ok) return;
    const data = await res.json();
    setProperties(data.properties ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const togglePublish = async (prop: AdminPropertyRow) => {
    const res = await fetch("/api/admin/properties", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: prop.id, is_published: !prop.is_published }),
    });
    if (!res.ok) {
      toast({ title: "Gagal mengubah status publikasi", type: "error" });
      return;
    }
    toast({
      title: prop.is_published ? "Properti disembunyikan dari publik" : "Properti dipublikasikan",
      type: "success",
    });
    void load();
  };

  const toggleVerify = async (prop: AdminPropertyRow) => {
    const nextVerified = !prop.is_verified;
    const res = await fetch("/api/admin/properties", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: prop.id, is_verified: nextVerified }),
    });
    if (!res.ok) {
      toast({ title: "Gagal mengubah status verifikasi", type: "error" });
      return;
    }
    toast({
      title: nextVerified ? "Kos ditandai Terverifikasi" : "Verifikasi kos dicabut",
      type: "success",
    });
    void load();
  };

  const toggleDemo = async (prop: AdminPropertyRow) => {
    const nextDemo = !prop.is_demo;
    const res = await fetch("/api/admin/properties", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: prop.id, is_demo: nextDemo }),
    });
    if (!res.ok) {
      toast({ title: "Gagal mengubah status demo", type: "error" });
      return;
    }
    toast({
      title: nextDemo ? "Ditandai sebagai Properti Demo" : "Ditandai sebagai Properti Mitra Asli",
      type: "success",
    });
    void load();
  };

  const handleDelete = async (prop: AdminPropertyRow) => {
    const res = await fetch(`/api/admin/properties?id=${encodeURIComponent(prop.id)}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    toast({ title: `Properti "${prop.title}" dihapus`, type: "info" });
    void load();
  };

  const bulkDemoPublish = async (publish: boolean) => {
    const res = await fetch("/api/admin/properties", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "bulk_demo_publish", is_published: publish }),
    });
    if (!res.ok) {
      toast({ title: "Gagal memperbarui properti demo", type: "error" });
      return;
    }
    toast({
      title: publish ? "Semua properti demo ditayangkan" : "Semua properti demo disembunyikan",
      type: "success",
    });
    void load();
  };

  const filtered = properties.filter((p) => {
    if (demoFilter === "demo" && !p.is_demo) return false;
    if (demoFilter === "mitra" && p.is_demo) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) ||
      p.city.toLowerCase().includes(q) ||
      p.business_name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Moderasi Properti Kos</h1>
          <p className="text-sm text-zinc-500">
            Pantau seluruh properti mitra, sembunyikan listing bermasalah, atau hapus properti.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <Input
              placeholder="Cari kos, kota, atau mitra..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <select
            value={demoFilter}
            onChange={(e) => setDemoFilter(e.target.value as "all" | "mitra" | "demo")}
            className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700"
          >
            <option value="all">Semua Tipe</option>
            <option value="mitra">Mitra Asli</option>
            <option value="demo">Demo Saja</option>
          </select>
          <Button size="sm" variant="outline" onClick={() => void bulkDemoPublish(false)}>
            <EyeOff className="h-3.5 w-3.5" />
            Sembunyikan Demo
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void bulkDemoPublish(true)}>
            <Eye className="h-3.5 w-3.5" />
            Tayangkan Demo
          </Button>
        </div>
      </div>

      <DemoModeToggle onChanged={() => void load()} />

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat daftar properti...</p>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="p-4">Properti Kos</th>
                  <th className="p-4">Mitra Pemilik</th>
                  <th className="p-4">Kamar &amp; Harga</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-zinc-400 shrink-0" />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-zinc-900">{p.title}</p>
                            {p.is_verified && (
                              <BadgeCheck className="h-4 w-4 text-[#0F5BFF] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-zinc-500">
                            {p.district}, {p.city} · {p.view_count} views
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-xs text-zinc-600">
                      <p className="font-semibold text-zinc-800">{p.business_name}</p>
                      <p>{p.owner_email}</p>
                    </td>
                    <td className="p-4 text-xs">
                      <p className="font-semibold text-zinc-900">
                        {p.min_price > 0 ? `${formatRupiah(p.min_price)}/bln` : "-"}
                      </p>
                      <p className="text-zinc-500">
                        {p.available_rooms}/{p.total_rooms} kamar tersedia
                      </p>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant={p.is_published ? "success" : "outline"}>
                          {p.is_published ? "Tayang" : "Disembunyikan"}
                        </Badge>
                        {p.is_verified && (
                          <Badge variant="outline" className="border-blue-200 bg-blue-50 text-[#0F5BFF]">
                            Terverifikasi
                          </Badge>
                        )}
                        <Badge
                          variant={p.is_demo ? "warning" : "outline"}
                          className={!p.is_demo ? "border-emerald-200 bg-emerald-50 text-emerald-700" : undefined}
                        >
                          {p.is_demo ? "Demo" : "Mitra Asli"}
                        </Badge>
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link href={`/kos/${p.slug}`} target="_blank">
                          <Button size="sm" variant="ghost" title="Lihat halaman publik">
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant={p.is_demo ? "outline" : "ghost"}
                          onClick={() => void toggleDemo(p)}
                          title={p.is_demo ? "Ubah ke Mitra Asli" : "Tandai sebagai Demo"}
                        >
                          {p.is_demo ? "Jadikan Mitra" : "Tandai Demo"}
                        </Button>
                        <Button
                          size="sm"
                          variant={p.is_verified ? "primary" : "outline"}
                          onClick={() => void toggleVerify(p)}
                          title={p.is_verified ? "Cabut verifikasi" : "Verifikasi kos"}
                        >
                          <BadgeCheck className="h-3.5 w-3.5" />
                          {p.is_verified ? "Terverifikasi" : "Verifikasi"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void togglePublish(p)}
                        >
                          {p.is_published ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              Sembunyikan
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              Tayangkan
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => void handleDelete(p)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-sm text-zinc-500">
                      Tidak ada properti yang cocok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
