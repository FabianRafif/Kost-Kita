"use client";

import * as React from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatRupiah } from "@/lib/utils";
import type { Property } from "@/types/database";

function formatShortPrice(price: number): string {
  if (price >= 1_000_000) {
    const jt = price / 1_000_000;
    return `Rp ${jt % 1 === 0 ? jt.toFixed(0) : jt.toFixed(1)}jt`;
  }
  if (price >= 1_000) {
    return `Rp ${Math.round(price / 1_000)}rb`;
  }
  return "Info";
}

export function MarketplaceMap({ properties }: { properties: Property[] }) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);

  const mappable = React.useMemo(
    () =>
      properties.filter(
        (p) =>
          typeof p.latitude === "number" &&
          typeof p.longitude === "number" &&
          !Number.isNaN(p.latitude) &&
          !Number.isNaN(p.longitude)
      ),
    [properties]
  );

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (!mapRef.current) {
      mapRef.current = L.map(el, {
        center: [-7.7956, 110.3695],
        zoom: 12,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    const layerGroup = L.layerGroup().addTo(map);

    if (mappable.length > 0) {
      const bounds = L.latLngBounds([]);
      for (const prop of mappable) {
        const lat = Number(prop.latitude);
        const lng = Number(prop.longitude);
        bounds.extend([lat, lng]);

        const label = prop.min_price > 0 ? formatShortPrice(prop.min_price) : "Lihat Kos";
        const icon = L.divIcon({
          className: "kostkita-map-pin",
          html: `<div style="background:${prop.is_demo ? "#f59e0b" : "#0F5BFF"};color:${prop.is_demo ? "#0f172a" : "#ffffff"};font-weight:800;font-size:11px;padding:4px 9px;border-radius:999px;white-space:nowrap;box-shadow:0 4px 12px rgba(15,23,42,0.28);border:2px solid #fff;">${label}</div>`,
          iconSize: [80, 28],
          iconAnchor: [40, 14],
        });

        const marker = L.marker([lat, lng], { icon }).addTo(layerGroup);
        const demoBadge = prop.is_demo
          ? `<div style="background:#fef3c7;color:#92400e;font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;margin-bottom:4px;display:inline-block;">Hanya Contoh,Tidak Untuk di pesan</div>`
          : "";
        const priceText =
          prop.min_price > 0 ? `${formatRupiah(prop.min_price)} /bln` : "Hubungi Pemilik";

        marker.bindPopup(`
          <div style="min-width:190px;font-family:system-ui,sans-serif;">
            ${demoBadge}
            <div style="font-weight:700;font-size:13px;color:#0f172a;margin-bottom:2px;">${prop.title}</div>
            <div style="font-size:11px;color:#64748b;margin-bottom:6px;">${[prop.district, prop.city].filter(Boolean).join(", ")}</div>
            <div style="font-weight:800;font-size:13px;color:#0F5BFF;margin-bottom:8px;">${priceText}</div>
            <a href="/kos/${prop.slug}" style="display:inline-block;background:#0F5BFF;color:#fff;text-decoration:none;font-size:11px;font-weight:700;padding:6px 12px;border-radius:999px;">Lihat Detail Kos →</a>
          </div>
        `);
      }

      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
    }

    return () => {
      layerGroup.remove();
    };
  }, [mappable]);

  React.useEffect(() => {
    return () => {
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Menampilkan <strong>{mappable.length}</strong> lokasi kos dengan koordinat peta
        </span>
        <span>Klik pin harga pada peta untuk melihat detail kos</span>
      </div>
      <div
        ref={containerRef}
        className="h-[380px] sm:h-[460px] w-full rounded-3xl border border-slate-200 overflow-hidden z-0"
      />
    </div>
  );
}
