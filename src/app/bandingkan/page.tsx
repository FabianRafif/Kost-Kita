"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeftRight, Trash2 } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import type { Property } from "@/types/database";
import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";
import { EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function BandingkanPage() {
  const [items, setItems] = React.useState<Property[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const load = async () => {
      try {
        const raw = localStorage.getItem("kostkita_compare_ids");
        const ids: string[] = raw ? JSON.parse(raw) : [];
        if (ids.length === 0) {
          setItems([]);
          return;
        }
        const res = await fetch("/api/marketplace/properties");
        if (res.ok) {
          const data = await res.json();
          const all = (data.properties as Property[]) ?? [];
          setItems(all.filter((p) => ids.includes(p.id)));
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const removeCompare = (id: string) => {
    const next = items.filter((i) => i.id !== id);
    setItems(next);
    localStorage.setItem("kostkita_compare_ids", JSON.stringify(next.map((i) => i.id)));
  };

  return (
    <div className="min-h-screen bg-white pb-24">
      <MarketplaceNav />
      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Bandingkan Kos</h1>
          <p className="text-sm text-zinc-500">Bandingkan harga, lokasi, ketersediaan, dan fasilitas hingga 3 kos.</p>
        </div>

        {loading ? (
          <p className="text-sm text-zinc-500">Memuat data perbandingan...</p>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<ArrowLeftRight className="h-6 w-6" />}
            title="Belum ada kos untuk dibandingkan"
            description="Klik tombol bandingkan (ikon panah) pada kartu kos di marketplace."
            action={
              <Link href="/">
                <Button size="sm" variant="outline">
                  Cari Kos
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-3xl border border-zinc-200 bg-white">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200">
                <tr>
                  <th className="p-4 font-semibold text-zinc-600 w-44">Kriteria</th>
                  {items.map((item) => (
                    <th key={item.id} className="p-4 font-bold text-zinc-900">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/kos/${item.slug}`} className="hover:underline line-clamp-1">
                          {item.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeCompare(item.id)}
                          className="text-zinc-400 hover:text-red-600 cursor-pointer"
                          title="Hapus"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                <tr>
                  <td className="p-4 font-medium text-zinc-500">Harga Mulai</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 font-bold text-zinc-900">
                      {item.min_price > 0 ? `${formatRupiah(item.min_price)}/bln` : "-"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-zinc-500">Lokasi</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 text-zinc-700">
                      {item.district}, {item.city}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-zinc-500">Jenis Kos</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-4 capitalize">
                      <Badge>{item.kost_type}</Badge>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-zinc-500">Kamar Tersedia</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-4">
                      <Badge variant={item.available_rooms > 0 ? "success" : "danger"}>
                        {item.available_rooms} dari {item.total_rooms} kamar
                      </Badge>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 font-medium text-zinc-500">Fasilitas</td>
                  {items.map((item) => (
                    <td key={item.id} className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {(item.property_facilities ?? []).map((pf) => (
                          <span
                            key={pf.facilities.id}
                            className="rounded-lg bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700"
                          >
                            {pf.facilities.name}
                          </span>
                        ))}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
