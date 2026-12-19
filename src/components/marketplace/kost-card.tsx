"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, MapPin, Star, DoorOpen, ArrowLeftRight, Check, BadgeCheck } from "lucide-react";
import { cn, formatRupiah } from "@/lib/utils";
import type { Property } from "@/types/database";

const KOST_TYPE_LABEL: Record<string, string> = {
  putra: "Kos Putra",
  putri: "Kos Putri",
  campur: "Kos Campur",
  eksklusif: "Eksklusif",
};

interface KostCardProps {
  property: Property;
  isFavorited?: boolean;
  isCompared?: boolean;
  onToggleFavorite?: (propertyId: string) => void;
  onToggleCompare?: (property: Property) => void;
  accentColor?: string;
  distanceKm?: number | null;
}

export function KostCard({
  property,
  isFavorited = false,
  isCompared = false,
  onToggleFavorite,
  onToggleCompare,
  accentColor,
  distanceKm,
}: KostCardProps) {
  const sortedImages = [...(property.property_images ?? [])].sort((a, b) => {
    if (a.is_primary !== b.is_primary) return a.is_primary ? -1 : 1;
    return a.sort_order - b.sort_order;
  });
  const coverImage = sortedImages[0]?.image_url;

  return (
    <div className="group flex flex-col overflow-hidden rounded-[22px] border border-slate-100 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.05)] transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_36px_rgba(15,91,255,0.10)]">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <Link href={`/kos/${property.slug}`} className="relative block h-full w-full">
          {coverImage ? (
            <Image
              src={coverImage}
              alt={property.title}
              fill
              sizes="(min-width: 1280px) 320px, (min-width: 640px) 50vw, 100vw"
              loading="lazy"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-slate-100 text-xs text-slate-500">
              Foto belum tersedia
            </div>
          )}
        </Link>

        {Boolean(property.is_demo) && (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-center bg-amber-400 px-3 py-1.5 shadow-sm">
            <span className="text-[11px] font-extrabold tracking-wide text-slate-950">
              Hanya Contoh,Tidak Untuk di pesan
            </span>
          </div>
        )}

        {/* Top Badges (Reference style frosted pills) */}
        <div
          className={cn(
            "absolute left-3 z-10 flex items-center gap-1.5",
            property.is_demo ? "top-10" : "top-3"
          )}
        >
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm"
            style={{ backgroundColor: accentColor || "#0F5BFF" }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            {KOST_TYPE_LABEL[property.kost_type] ?? property.kost_type}
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md",
              property.available_rooms > 0
                ? "bg-white/95 text-emerald-700"
                : "bg-slate-900/80 text-white"
            )}
          >
            {property.available_rooms > 0
              ? `Sisa ${property.available_rooms}`
              : "Penuh"}
          </span>
        </div>

        {/* Favorite & Compare Actions */}
        <div
          className={cn(
            "absolute right-3 z-10 flex items-center gap-1.5",
            property.is_demo ? "top-10" : "top-3"
          )}
        >
          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(property)}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition-colors cursor-pointer",
                isCompared ? "text-[#0F5BFF] ring-2 ring-[#0F5BFF]" : "text-slate-500 hover:text-[#0F5BFF]"
              )}
              title="Bandingkan Kos"
              aria-label="Bandingkan Kos"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>
          )}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(property.id)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition-colors cursor-pointer"
              title="Simpan Favorit"
              aria-label="Simpan Favorit"
            >
              <Heart
                className={cn(
                  "h-4 w-4 transition-colors",
                  isFavorited ? "fill-red-500 text-red-500" : "text-slate-600"
                )}
              />
            </button>
          )}
        </div>
      </div>

      <Link href={`/kos/${property.slug}`} className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div className="space-y-1.5">
          {/* Price + Rating row (Reference style) */}
          <div className="flex items-center justify-between gap-2">
            <p className="text-base font-extrabold text-[#0F5BFF]">
              {property.min_price > 0 ? formatRupiah(property.min_price) : "Hubungi Pemilik"}
              {property.min_price > 0 && (
                <span className="text-xs font-medium text-slate-400"> /bln</span>
              )}
            </p>
            {Number(property.avg_rating) > 0 && (
              <div className="flex items-center gap-1 text-xs font-semibold text-slate-700 shrink-0">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span>{Number(property.avg_rating).toFixed(1)}</span>
              </div>
            )}
          </div>

          <h3 className="flex items-center gap-1.5 text-sm sm:text-base font-bold text-slate-900">
            <span className="line-clamp-1">{property.title}</span>
            {property.is_verified && (
              <BadgeCheck
                className="h-4 w-4 shrink-0 text-[#0F5BFF]"
                aria-label="Kos Terverifikasi"
              />
            )}
          </h3>

          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-1 min-w-0">
              <MapPin className="h-3.5 w-3.5 text-[#0F5BFF] shrink-0" />
              <span className="line-clamp-1">
                {[property.district, property.city].filter(Boolean).join(", ")}
              </span>
            </div>
            {typeof distanceKm === "number" && (
              <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#0F5BFF]">
                {distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`}
              </span>
            )}
          </div>
        </div>

        {/* Spec / Facility Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            <DoorOpen className="h-3 w-3 text-[#0F5BFF]" />
            {property.total_rooms} Kamar
          </span>
          {(property.property_facilities ?? []).slice(0, 2).map((pf) => (
            <span
              key={pf.facilities.id}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600"
            >
              <Check className="h-3 w-3 text-[#0F5BFF]" />
              {pf.facilities.name}
            </span>
          ))}
        </div>
      </Link>
    </div>
  );
}
