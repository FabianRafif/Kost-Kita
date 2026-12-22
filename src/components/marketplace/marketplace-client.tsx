"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  MapPin,
  ChevronDown,
  Award,
  Clock,
  Flame,
  Building2,
  QrCode,
  MessageCircle,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Megaphone,
  Tag,
  LocateFixed,
  Map as MapIcon,
  LayoutGrid,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { clearOptimisticFavorite, recordOptimisticFavorite } from "@/lib/favorites-sync";
import type { Facility, Property } from "@/types/database";
import type { AdBannerItem, PromoConfig, RunningTextConfig } from "@/lib/promo-defaults";
import { KostCard } from "./kost-card";
import { PromoAdCarousel } from "./promo-ad-carousel";
import { DemoConsultButton } from "./demo-consult-modal";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";

const MarketplaceMap = dynamic(
  () => import("./marketplace-map").then((m) => m.MarketplaceMap),
  {
    ssr: false,
    loading: () => (
      <div className="h-[380px] sm:h-[460px] w-full rounded-3xl border border-slate-200 bg-slate-50 flex items-center justify-center text-xs text-slate-500">
        Memuat peta interaktif...
      </div>
    ),
  }
);

const CATEGORIES = [
  { key: "all", label: "Semua Kos" },
  { key: "putra", label: "Kos Putra" },
  { key: "putri", label: "Kos Putri" },
  { key: "campur", label: "Kos Campur" },
  { key: "eksklusif", label: "Kos Eksklusif" },
  { key: "dekat-kampus", label: "Kos Dekat Kampus" },
  { key: "dekat-kantor", label: "Kos Dekat Kantor" },
];

interface MarketplaceClientProps {
  initialProperties: Property[];
  facilities: Facility[];
  cities: string[];
  initialFavoriteIds: string[];
  initialRunningText?: RunningTextConfig | null;
  initialPromo?: PromoConfig | null;
  initialAdBanners?: AdBannerItem[];
  userId: string | null;
  userRole?: string | null;
  isLoggedIn?: boolean;
}

export function MarketplaceClient({
  initialProperties,
  facilities,
  cities,
  initialFavoriteIds,
  initialRunningText = null,
  initialPromo = null,
  initialAdBanners = [],
  userId,
  userRole,
  isLoggedIn,
}: MarketplaceClientProps) {
  const { toast } = useToast();
  const [properties, setProperties] = React.useState<Property[]>(initialProperties);
  const [favoriteIds, setFavoriteIds] = React.useState<string[]>(initialFavoriteIds);
  const [compareIds, setCompareIds] = React.useState<string[]>([]);

  // Search & Filters
  const router = useRouter();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedCity, setSelectedCity] = React.useState("");
  const [nearbyActive, setNearbyActive] = React.useState(false);
  const [locating, setLocating] = React.useState(false);
  const [userCoords, setUserCoords] = React.useState<{ lat: number; lng: number } | null>(null);
  const [selectedCategory, setSelectedCategory] = React.useState("all");
  const [maxPrice, setMaxPrice] = React.useState("");
  const [minPrice, setMinPrice] = React.useState("");
  const [districtFilter, setDistrictFilter] = React.useState("");
  const [onlyAvailable, setOnlyAvailable] = React.useState(false);
  const [paymentScheme, setPaymentScheme] = React.useState("");
  const [selectedFacilityIds, setSelectedFacilityIds] = React.useState<string[]>([]);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"grid" | "map">("grid");
  const [runningText, setRunningText] = React.useState<RunningTextConfig | null>(initialRunningText);
  const [promo, setPromo] = React.useState<PromoConfig | null>(initialPromo);
  const [adBanners, setAdBanners] = React.useState<AdBannerItem[]>(initialAdBanners);

  const fetchPromoAndRunningText = React.useCallback(async () => {
    try {
      const res = await fetch("/api/marketplace/promo");
      if (!res.ok) return;
      const data = await res.json();
      setRunningText(data.runningText ?? null);
      setPromo(data.promo ?? null);
      setAdBanners(data.adBanners ?? []);
    } catch {
      // ignore
    }
  }, []);

  // Load compare list from localStorage
  React.useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem("kostkita_compare_ids");
        if (saved) setCompareIds(JSON.parse(saved));
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const fetchLatestProperties = React.useCallback(async () => {
    try {
      const res = await fetch("/api/marketplace/properties", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.properties) {
        setProperties(data.properties as Property[]);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  // Live SSE + Polling Sync (works across Vercel serverless & mobile without refresh)
  React.useEffect(() => {
    let es: EventSource | null = null;
    const timer = setTimeout(() => {
      es = new EventSource("/api/realtime/stream");
      es.onmessage = (e) => {
        try {
          const evt = JSON.parse(e.data);
          if (["marketplace", "rooms", "subscriptions"].includes(evt.topic)) {
            void fetchLatestProperties();
          }
          if (evt.topic === "promo") {
            void fetchPromoAndRunningText();
          }
        } catch {
          // ignore
        }
      };
    }, 1500);

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchLatestProperties();
        void fetchPromoAndRunningText();
      }
    }, 30000);
    const onFocus = () => {
      void fetchLatestProperties();
      void fetchPromoAndRunningText();
    };
    window.addEventListener("focus", onFocus);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      es?.close();
    };
  }, [fetchLatestProperties, fetchPromoAndRunningText]);

  const toggleFavorite = async (propertyId: string) => {
    if (!userId) {
      toast({
        title: "Masuk untuk menyimpan favorit",
        description: "Silakan login terlebih dahulu untuk menyimpan kos favorit.",
        type: "info",
      });
      return;
    }

    const exists = favoriteIds.includes(propertyId);
    const targetProperty = initialProperties.find((p) => p.id === propertyId);
    setFavoriteIds((prev) =>
      exists ? prev.filter((id) => id !== propertyId) : [...prev, propertyId]
    );
    if (targetProperty) {
      recordOptimisticFavorite(targetProperty, !exists);
    }
    try {
      const res = await fetch("/api/marketplace/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ property_id: propertyId }),
        keepalive: true,
      });
      if (!res.ok) {
        if (targetProperty) recordOptimisticFavorite(targetProperty, exists);
        setFavoriteIds((prev) =>
          exists ? [...prev, propertyId] : prev.filter((id) => id !== propertyId)
        );
        return;
      }
      clearOptimisticFavorite(propertyId);
      router.refresh();
    } catch {
      if (targetProperty) recordOptimisticFavorite(targetProperty, exists);
      setFavoriteIds((prev) =>
        exists ? [...prev, propertyId] : prev.filter((id) => id !== propertyId)
      );
    }
  };

  const toggleCompare = (property: Property) => {
    setCompareIds((prev) => {
      const exists = prev.includes(property.id);
      let next: string[];
      if (exists) {
        next = prev.filter((id) => id !== property.id);
      } else {
        if (prev.length >= 3) {
          toast({
            title: "Maksimal 3 kos",
            description: "Kamu bisa membandingkan hingga 3 kos sekaligus.",
            type: "info",
          });
          return prev;
        }
        next = [...prev, property.id];
      }
      localStorage.setItem("kostkita_compare_ids", JSON.stringify(next));
      return next;
    });
  };

  const handleToggleNearby = () => {
    if (nearbyActive) {
      setNearbyActive(false);
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast({
        title: "GPS tidak tersedia",
        description: "Perangkat atau browser ini tidak mendukung akses lokasi.",
        type: "error",
      });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setNearbyActive(true);
        setSelectedCity("");
        setLocating(false);
        toast({ title: "Menampilkan kos terdekat dari lokasimu", type: "success" });
      },
      () => {
        setLocating(false);
        toast({
          title: "Lokasi tidak diizinkan",
          description: "Aktifkan izin lokasi untuk mengurutkan kos terdekat.",
          type: "info",
        });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const distanceById = React.useMemo(() => {
    const map = new Map<string, number>();
    if (!userCoords) return map;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    for (const p of properties) {
      if (p.latitude == null || p.longitude == null) continue;
      const dLat = toRad(p.latitude - userCoords.lat);
      const dLng = toRad(p.longitude - userCoords.lng);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(userCoords.lat)) *
          Math.cos(toRad(p.latitude)) *
          Math.sin(dLng / 2) *
          Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      map.set(p.id, 6371 * c);
    }
    return map;
  }, [properties, userCoords]);

  const filtered = React.useMemo(() => {
    const base = properties.filter((p) => {
      if (selectedCity && p.city.toLowerCase() !== selectedCity.toLowerCase()) return false;
      if (districtFilter && !p.district.toLowerCase().includes(districtFilter.toLowerCase())) {
        return false;
      }
      if (selectedCategory !== "all") {
        if (["putra", "putri", "campur", "eksklusif"].includes(selectedCategory)) {
          if (p.kost_type !== selectedCategory) return false;
        } else if (!p.category_tags?.includes(selectedCategory)) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const haystack = `${p.title} ${p.city} ${p.district} ${p.address}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (minPrice && p.min_price < Number(minPrice)) return false;
      if (maxPrice && p.min_price > Number(maxPrice)) return false;
      if (onlyAvailable && p.available_rooms <= 0) return false;
      if (paymentScheme && p.payment_scheme !== paymentScheme && p.payment_scheme !== "keduanya") {
        return false;
      }
      if (selectedFacilityIds.length > 0) {
        const propFacIds = (p.property_facilities ?? []).map((pf) => pf.facilities.id);
        const hasAll = selectedFacilityIds.every((fid) => propFacIds.includes(fid));
        if (!hasAll) return false;
      }
      return true;
    });
    if (nearbyActive && userCoords) {
      return [...base].sort((a, b) => {
        const da = distanceById.get(a.id) ?? Number.POSITIVE_INFINITY;
        const db = distanceById.get(b.id) ?? Number.POSITIVE_INFINITY;
        return da - db;
      });
    }
    return base;
  }, [
    properties,
    selectedCity,
    nearbyActive,
    userCoords,
    distanceById,
    districtFilter,
    selectedCategory,
    searchQuery,
    minPrice,
    maxPrice,
    onlyAvailable,
    paymentScheme,
    selectedFacilityIds,
  ]);

  const recommendedList = React.useMemo(
    () =>
      [...filtered]
        .sort((a, b) => Number(b.avg_rating) - Number(a.avg_rating) || b.available_rooms - a.available_rooms)
        .slice(0, 6),
    [filtered]
  );

  const popularList = React.useMemo(
    () =>
      [...filtered]
        .sort((a, b) => b.view_count + b.whatsapp_clicks - (a.view_count + a.whatsapp_clicks))
        .slice(0, 6),
    [filtered]
  );

  const activeFilterCount =
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (districtFilter ? 1 : 0) +
    (onlyAvailable ? 1 : 0) +
    (paymentScheme ? 1 : 0) +
    selectedFacilityIds.length;

  const dashboardHref =
    userRole === "super_admin" ? "/admin" : userRole === "mitra" ? "/mitra" : "/profil";

  return (
    <div className="min-h-screen bg-white pb-28 md:pb-14">
      {/* Live Realtime Running Text Bar */}
      {runningText?.is_active && runningText.text && (
        <div className="w-full overflow-hidden bg-[#0F5BFF] text-white py-2 text-xs font-medium">
          <div className="animate-marquee flex items-center gap-12 whitespace-nowrap">
            {[0, 1].map((dup) => (
              <span key={dup} className="inline-flex items-center gap-2.5 px-4">
                <Megaphone className="h-3.5 w-3.5 shrink-0 text-sky-200" />
                <span>{runningText.text}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Desktop Split Hero Section (Clean White Background, No Texture) */}
      <section className="hidden lg:block relative bg-white pt-6 pb-16 px-10">
        <div className="mx-auto max-w-[1400px] relative">
          <div className="relative rounded-[32px] bg-white shadow-[0_20px_55px_-15px_rgba(15,23,42,0.10)] border border-slate-100">
            <div className="grid grid-cols-12 overflow-hidden rounded-[32px]">
              {/* Left Hero Content */}
              <div className="col-span-6 relative px-10 py-10 pb-24 flex flex-col justify-between bg-white">
                <BrandLogo size="md" />

                <div className="mt-10 space-y-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-100 px-3.5 py-1 text-xs font-semibold text-[#0F5BFF]">
                    Platform Sewa &amp; Manajemen Kos #1
                  </span>
                  <h1 className="text-[42px] font-extrabold tracking-tight text-slate-900 leading-[1.16]">
                    Temukan Kos{" "}
                    <span className="text-[#0F5BFF] italic font-semibold">Impian</span>
                    <br />
                    Lebih Mudah &amp; Aman
                  </h1>
                  <p className="text-sm text-slate-600 max-w-md leading-relaxed">
                    Cek ketersediaan kamar real-time, foto asli sesuai kondisi, chat pemilik kos langsung, dan bayar tagihan kamar praktis pakai QR.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-slate-200/80 px-3 py-1 text-[11px] font-medium text-slate-700 shadow-xs">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      Foto Asli &amp; Akurat
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-slate-200/80 px-3 py-1 text-[11px] font-medium text-slate-700 shadow-xs">
                      <QrCode className="h-3.5 w-3.5 text-[#0F5BFF]" />
                      QR Tagihan Kamar
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 border border-slate-200/80 px-3 py-1 text-[11px] font-medium text-slate-700 shadow-xs">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#0F5BFF]" />
                      Langsung ke Pemilik
                    </span>
                  </div>
                </div>

                <div className="h-16" />
              </div>

              {/* Right Hero Photo + Integrated Desktop Nav */}
              <div className="col-span-6 relative min-h-[500px]">
                <Image
                  src="/images/hero-kost.jpg"
                  alt="Kost Modern"
                  fill
                  priority
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-slate-900/25 via-transparent to-slate-900/20" />

                {/* Floating Glass Badges on Photo */}
                <div className="absolute bottom-8 right-8 z-10 flex items-center gap-2.5 rounded-2xl bg-white/90 backdrop-blur-md px-4 py-2.5 shadow-lg border border-white/60">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0F5BFF] text-white">
                    <QrCode className="h-4 w-4" />
                  </span>
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-slate-900">Bayar Kos via QR Kamar</p>
                    <p className="text-[10px] text-slate-500">Langsung ke rekening owner + PDF</p>
                  </div>
                </div>

                <nav className="flex items-center justify-end gap-7 px-8 pt-7 relative z-10">
                  <a
                    href="#daftar-kos"
                    className="text-sm font-medium text-white drop-shadow-sm hover:text-blue-100 transition-colors"
                  >
                    Cari Kos
                  </a>
                  <Link
                    href="/favorit"
                    prefetch={false}
                    className="text-sm font-medium text-white drop-shadow-sm hover:text-blue-100 transition-colors"
                  >
                    Favorit
                  </Link>
                  <Link
                    href="/bandingkan"
                    className="text-sm font-medium text-white drop-shadow-sm hover:text-blue-100 transition-colors"
                  >
                    Bandingkan
                  </Link>
                  <Link
                    href={isLoggedIn ? dashboardHref : "/login"}
                    className="inline-flex items-center justify-center rounded-full bg-[#0F5BFF] px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/30 hover:bg-[#0B49D1] transition-colors"
                  >
                    {isLoggedIn ? "Dashboard" : "Masuk"}
                  </Link>
                </nav>
              </div>
            </div>

            {/* Overlapping Desktop Search Pill */}
            <div className="absolute left-10 bottom-20 w-[calc(50%-5rem)] z-20">
              <div className="flex items-center gap-2 rounded-full bg-white p-2 shadow-[0_14px_38px_rgba(15,23,42,0.12)] border border-slate-100">
                <Search className="h-5 w-5 text-slate-400 ml-3 shrink-0" />
                <input
                  type="text"
                  aria-label="Cari nama kos, alamat, atau kota"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama kos, alamat, atau kota..."
                  className="h-10 w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setFilterOpen(true)}
                  className={cn(
                    "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer",
                    activeFilterCount > 0
                      ? "bg-slate-900 text-white"
                      : "bg-blue-50 text-[#0F5BFF] hover:bg-blue-100"
                  )}
                  aria-label="Filter pencarian"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  {activeFilterCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-bold text-white">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
                <a
                  href="#daftar-kos"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0F5BFF] text-white shadow-sm hover:bg-[#0B49D1] transition-colors"
                  aria-label="Cari kos"
                >
                  <Search className="h-4 w-4" />
                </a>
              </div>
            </div>

            {/* Floating Bottom-Center Stats Card */}
            <div className="mx-auto max-w-2xl -mb-10 -mt-10 relative z-20 rounded-2xl bg-white px-8 py-6 shadow-[0_20px_50px_rgba(15,23,42,0.09)] border border-slate-100 grid grid-cols-3 divide-x divide-slate-100 text-center">
              <div className="px-2">
                <p className="text-2xl font-extrabold text-[#0F5BFF]">5000+</p>
                <p className="mt-1 text-sm font-medium text-slate-700">Kamar Kost</p>
              </div>
              <div className="px-2">
                <p className="text-2xl font-extrabold text-[#0F5BFF]">1000+</p>
                <p className="mt-1 text-sm font-medium text-slate-700">Pengguna Aktif</p>
              </div>
              <div className="px-2">
                <p className="text-2xl font-extrabold text-[#0F5BFF]">147</p>
                <p className="mt-1 text-sm font-medium text-slate-700">Kota di Indonesia</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile App-Style Top Section (Matches Reference Center Screen) */}
      <section className="lg:hidden px-4 pt-7 pb-2 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-slate-500">Lokasi</p>
            <div className="relative inline-flex items-center gap-1">
              <MapPin className="h-4 w-4 text-[#0F5BFF]" />
              <select
                aria-label="Pilih Kota Mobile"
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="appearance-none bg-transparent pr-5 text-sm font-bold text-slate-900 focus:outline-none"
              >
                <option value="">Semua Kota</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown className="h-3.5 w-3.5 text-slate-500 -ml-4 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Mobile Search + Royal Blue Filter Circle */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              aria-label="Cari nama kos, area, atau kota"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama kos, area, atau kota..."
              className="h-12 w-full rounded-full border border-slate-200 bg-white pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-500 shadow-sm focus:border-[#0F5BFF] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0F5BFF] text-white shadow-md shadow-blue-500/25 cursor-pointer"
            aria-label="Filter pencarian"
          >
            <SlidersHorizontal className="h-5 w-5" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[10px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Compact Mobile Hero Card */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0F5BFF] to-[#0A3FB5] p-5 text-white shadow-lg shadow-blue-500/20">
          <div className="relative z-10 space-y-2 max-w-[75%]">
            <p className="text-[11px] font-semibold text-blue-100">Hunian Aman &amp; Nyaman</p>
            <h1 className="text-xl font-extrabold leading-snug">
              Temukan Kos <span className="italic font-semibold">Impianmu</span>
            </h1>
            <p className="text-xs text-blue-100/90">
              Cek kamar tersedia &amp; bayar tagihan praktis pakai QR.
            </p>
          </div>
          <Image
            src="/images/hero-kost.jpg"
            alt="Kost"
            width={128}
            height={140}
            priority
            sizes="128px"
            className="absolute right-0 top-0 h-full w-32 object-cover opacity-35 mask-image"
          />
        </div>
      </section>

      <div id="daftar-kos" className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10 pt-5 lg:pt-12 space-y-8">
        {/* Live Realtime Promo Kost Banner */}
        {promo?.is_published && (
          <div className="rounded-3xl border border-blue-100 bg-gradient-to-r from-[#0F5BFF] to-[#1D4ED8] p-5 sm:p-7 text-white shadow-[0_14px_35px_rgba(15,91,255,0.22)] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-blue-50">
                  <Tag className="h-3 w-3" />
                  {promo.badge || "Promo Kost"}
                </span>
                {promo.discount_label && (
                  <span className="rounded-full bg-amber-400 px-3 py-0.5 text-[11px] font-extrabold text-slate-900">
                    {promo.discount_label}
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold">{promo.title}</h2>
              {promo.description && (
                <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">{promo.description}</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {promo.promo_code && (
                <div className="rounded-2xl border border-white/25 bg-white/10 px-4 py-2 text-center">
                  <p className="text-[10px] uppercase tracking-wider text-blue-100">Kode Promo</p>
                  <p className="text-sm font-extrabold tracking-widest">{promo.promo_code}</p>
                </div>
              )}
              {promo.valid_until && (
                <span className="text-xs text-blue-100">s.d. {promo.valid_until}</span>
              )}
            </div>
          </div>
        )}

        {/* Moving Landscape Ad Banner (160x60 / 8:3 ratio) */}
        <PromoAdCarousel banners={adBanners} />

        {/* Horizontal Category & Area Pills */}
        <section className="space-y-4">
          {cities.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Area Populer
              </p>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setNearbyActive(false);
                    setSelectedCity("");
                  }}
                  className={cn(
                    "shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    selectedCity === "" && !nearbyActive
                      ? "bg-[#0F5BFF] text-white shadow-sm shadow-blue-500/20"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50/40"
                  )}
                >
                  Semua Area
                </button>
                <button
                  type="button"
                  onClick={handleToggleNearby}
                  disabled={locating}
                  className={cn(
                    "shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                    nearbyActive
                      ? "bg-[#0F5BFF] text-white shadow-sm shadow-blue-500/20"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50/40"
                  )}
                >
                  <LocateFixed className={cn("h-3 w-3", nearbyActive ? "text-white" : "text-[#0F5BFF]")} />
                  {locating ? "Mencari..." : "Terdekat"}
                </button>
                {cities.map((city) => {
                  const active = !nearbyActive && selectedCity.toLowerCase() === city.toLowerCase();
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => {
                        setNearbyActive(false);
                        setSelectedCity(city);
                      }}
                      className={cn(
                        "shrink-0 inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                        active
                          ? "bg-[#0F5BFF] text-white shadow-sm shadow-blue-500/20"
                          : "border border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50/40"
                      )}
                    >
                      <MapPin className="h-3 w-3 text-[#0F5BFF]" />
                      {city}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Kategori Kos</p>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setSelectedCategory(cat.key)}
                    className={cn(
                      "shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
                      active
                        ? "bg-[#0F5BFF] text-white shadow-md shadow-blue-500/20"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50/40"
                    )}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

      {/* Main Results */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6 text-[#F97316]" />}
          title="Belum ada kos yang cocok"
          description="Coba ubah kata kunci pencarian, kota, atau reset filter untuk melihat pilihan kos lainnya."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setSelectedCity("");
                setSelectedCategory("all");
                setMinPrice("");
                setMaxPrice("");
                setDistrictFilter("");
                setOnlyAvailable(false);
                setPaymentScheme("");
                setSelectedFacilityIds([]);
              }}
            >
              Reset Filter
            </Button>
          }
        />
      ) : (
        <div className="space-y-12">
          {/* Rekomendasi Kos */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#0F5BFF]">
                  <Award className="h-4 w-4" />
                </span>
                <h2 className="text-lg font-extrabold text-slate-900">Rekomendasi Kos</h2>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1 transition-colors cursor-pointer",
                      viewMode === "grid" ? "bg-[#0F5BFF] text-white" : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    Daftar
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("map")}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-3 py-1 transition-colors cursor-pointer",
                      viewMode === "map" ? "bg-[#0F5BFF] text-white" : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                    Peta
                  </button>
                </div>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#0F5BFF]">
                  {filtered.length} properti
                </span>
              </div>
            </div>
            {viewMode === "map" ? (
              <MarketplaceMap properties={filtered} />
            ) : (
            <div
              className={cn(
                "grid grid-cols-1 sm:grid-cols-2 gap-5",
                recommendedList.length >= 4
                  ? "lg:grid-cols-3 xl:grid-cols-4"
                  : recommendedList.length === 3
                  ? "lg:grid-cols-3"
                  : "lg:grid-cols-2"
              )}
            >
              {recommendedList.map((prop) => (
                <KostCard
                  key={prop.id}
                  property={prop}
                  isFavorited={favoriteIds.includes(prop.id)}
                  isCompared={compareIds.includes(prop.id)}
                  onToggleFavorite={toggleFavorite}
                  onToggleCompare={toggleCompare}
                  distanceKm={nearbyActive ? distanceById.get(prop.id) ?? null : null}
                />
              ))}
            </div>
            )}
          </section>

          {/* Daftar Kos Terbaru */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#0F5BFF]">
                <Clock className="h-4 w-4" />
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">Daftar Kos Terbaru</h2>
            </div>
            <div
              className={cn(
                "grid grid-cols-1 sm:grid-cols-2 gap-5",
                filtered.length >= 4
                  ? "lg:grid-cols-3 xl:grid-cols-4"
                  : filtered.length === 3
                  ? "lg:grid-cols-3"
                  : "lg:grid-cols-2"
              )}
            >
              {filtered.map((prop) => (
                <KostCard
                  key={`latest-${prop.id}`}
                  property={prop}
                  isFavorited={favoriteIds.includes(prop.id)}
                  isCompared={compareIds.includes(prop.id)}
                  onToggleFavorite={toggleFavorite}
                  onToggleCompare={toggleCompare}
                  distanceKm={nearbyActive ? distanceById.get(prop.id) ?? null : null}
                />
              ))}
            </div>
          </section>

          {/* Kos Populer */}
          <section className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#0F5BFF]">
                <Flame className="h-4 w-4" />
              </span>
              <h2 className="text-lg font-extrabold text-slate-900">Kos Populer</h2>
            </div>
            <div
              className={cn(
                "grid grid-cols-1 sm:grid-cols-2 gap-5",
                popularList.length >= 4
                  ? "lg:grid-cols-3 xl:grid-cols-4"
                  : popularList.length === 3
                  ? "lg:grid-cols-3"
                  : "lg:grid-cols-2"
              )}
            >
              {popularList.map((prop) => (
                <KostCard
                  key={`pop-${prop.id}`}
                  property={prop}
                  isFavorited={favoriteIds.includes(prop.id)}
                  isCompared={compareIds.includes(prop.id)}
                  onToggleFavorite={toggleFavorite}
                  onToggleCompare={toggleCompare}
                  distanceKm={nearbyActive ? distanceById.get(prop.id) ?? null : null}
                />
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Kenapa Pakai Kost Kita */}
      <section className="pt-6 space-y-5">
        <div className="text-center max-w-xl mx-auto space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
            Kenapa Kost Kita
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#16325B]">
            Cari &amp; Bayar Kos Lebih Praktis
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-[24px] border border-zinc-100 bg-white p-6 shadow-[0_6px_24px_rgba(15,23,42,0.05)] space-y-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-[#F97316]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <h3 className="text-base font-bold text-[#16325B]">Info Kamar Akurat</h3>
            <p className="text-xs sm:text-sm text-zinc-500 leading-relaxed">
              Foto asli, harga transparan, serta status ketersediaan kamar selalu sinkron secara real-time.
            </p>
          </div>

          <div className="rounded-[24px] border border-zinc-100 bg-white p-6 shadow-[0_6px_24px_rgba(15,23,42,0.05)] space-y-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-[#1D9BF0]">
              <QrCode className="h-5 w-5" />
            </span>
            <h3 className="text-base font-bold text-[#16325B]">QR Tagihan per Kamar</h3>
            <p className="text-xs sm:text-sm text-zinc-500 leading-relaxed">
              Setiap kamar punya QR unik untuk cek tagihan, transfer ke rekening owner, dan unduh PDF.
            </p>
          </div>

          <div className="rounded-[24px] border border-zinc-100 bg-white p-6 shadow-[0_6px_24px_rgba(15,23,42,0.05)] space-y-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-50 text-[#F97316]">
              <MessageCircle className="h-5 w-5" />
            </span>
            <h3 className="text-base font-bold text-[#16325B]">Terhubung Langsung</h3>
            <p className="text-xs sm:text-sm text-zinc-500 leading-relaxed">
              Tanya jadwal survei atau detail kamar langsung ke pemilik kos melalui WhatsApp tanpa perantara.
            </p>
          </div>
        </div>
      </section>

      {/* Owner CTA Banner with Transparent Person Cutout (Hidden when already logged in as Mitra) */}
      {userRole !== "mitra" && (
        <section className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#0F5BFF] text-white shadow-[0_22px_55px_rgba(15,91,255,0.20)]">
        <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-[#0F5BFF]/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-10 h-72 w-72 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 space-y-5 relative z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3.5 py-1 text-xs font-semibold text-blue-200">
              Program Kemitraan Kost Kita
            </span>

            <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              Punya Kosan atau Kontrakan?{" "}
              <span className="text-sky-300">Yuk Gabung Jadi Mitra!</span>
            </h2>

            <p className="text-sm text-slate-200 max-w-xl leading-relaxed">
              Kelola hunian lebih modern, terima pembayaran langsung ke rekening kamu, dan jangkau ribuan pencari kos aktif setiap hari.
            </p>

            <ul className="space-y-2 text-xs sm:text-sm text-slate-100">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-sky-300 shrink-0" />
                <span>Halaman brand kos sendiri &amp; tampil di pencarian utama</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-sky-300 shrink-0" />
                <span>QR Code tagihan unik per kamar + cetak kartu PDF siap tempel</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-sky-300 shrink-0" />
                <span>Pembayaran sewa langsung ke rekening pribadi pemilik kos</span>
              </li>
            </ul>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0F5BFF] px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/35 hover:bg-[#0B49D1] transition-colors"
              >
                Daftar Jadi Mitra
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors"
              >
                Masuk Panel Mitra
              </Link>
              <DemoConsultButton />
            </div>
          </div>

          <div className="lg:col-span-5 relative flex items-end justify-center self-end pt-2 lg:pt-8 px-6">
            <div className="pointer-events-none absolute bottom-6 h-56 w-56 rounded-full bg-gradient-to-t from-[#0F5BFF]/35 to-sky-300/20 blur-2xl" />
            <Image
              src="/images/mitra-person.png"
              alt="Gabung Jadi Mitra Kost Kita"
              width={682}
              height={1082}
              quality={95}
              loading="lazy"
              sizes="(min-width: 1024px) 520px, 360px"
              className="relative z-10 h-64 sm:h-72 lg:h-[360px] w-auto object-contain object-bottom drop-shadow-[0_18px_35px_rgba(0,0,0,0.35)] select-none"
            />
            <div className="hidden sm:flex items-center gap-2 absolute bottom-6 left-4 lg:left-0 z-20 rounded-2xl bg-white px-4 py-2.5 text-slate-900 shadow-xl">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#0F5BFF] font-extrabold text-xs">
                500+
              </span>
              <div className="leading-tight">
                <p className="text-xs font-bold text-slate-900">Mitra Pemilik Kos</p>
                <p className="text-[10px] text-slate-500">Sudah bergabung</p>
              </div>
            </div>
          </div>
        </div>
        </section>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-100 pt-8 pb-24 md:pb-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-6 space-y-3">
            <BrandLogo size="sm" />
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Tentang Kami
              </p>
              <p className="text-xs leading-relaxed text-slate-600 max-w-md">
                Kost Kita adalah platform pencarian dan manajemen kos modern yang menghubungkan pencari kos langsung dengan pemilik terpercaya, lengkap dengan cek kamar realtime, pengajuan sewa online, dan pembayaran QR unik per kamar.
              </p>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Menu Utama
            </p>
            <div className="flex flex-wrap md:flex-col gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
              <a href="#daftar-kos" className="hover:text-[#0F5BFF]">Cari Kos</a>
              <Link href="/favorit" prefetch={false} className="hover:text-[#0F5BFF]">Favorit</Link>
              <Link href="/bandingkan" className="hover:text-[#0F5BFF]">Bandingkan</Link>
              <Link href="/login" className="hover:text-[#0F5BFF]">Masuk</Link>
              <Link href="/gabung-mitra" className="text-[#E85D24] hover:underline font-semibold">Gabung Mitra</Link>
              <Link href="/privasi" className="hover:text-[#0F5BFF]">Kebijakan Privasi</Link>
              <Link href="/syarat" className="hover:text-[#0F5BFF]">Syarat &amp; Ketentuan</Link>
              <a
                href="/downloads/KostKita-v1.2.0.apk"
                download="KostKita-v1.2.0.apk"
                className="text-[#0F5BFF] hover:underline font-semibold"
              >
                Download Aplikasi (.APK)
              </a>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Layanan &amp; Keamanan
            </p>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>Terhubung langsung ke pemilik kos</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>Tagihan &amp; QR kamar transparan</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>Komplain penghuni terpantau</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            © {new Date().getFullYear()} Kost Kita ·{" "}
            <span className="font-semibold text-slate-700">Di bawah naungan Arvanta Studio</span>. All rights reserved.
          </p>
          <p>Hunian Aman &amp; Nyaman di Seluruh Indonesia</p>
        </div>
      </footer>

      {/* Filter Modal */}
      <Modal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Pencarian Kos"
        description="Sesuaikan kriteria kos yang kamu cari"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Kota"
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
            >
              <option value="">Semua Kota</option>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Input
              label="Kecamatan"
              placeholder="Contoh: Setiabudi"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Harga Min (Rp)"
              type="number"
              placeholder="500000"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
            />
            <Input
              label="Harga Maks (Rp)"
              type="number"
              placeholder="3000000"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
            />
          </div>

          <Select
            label="Skema Pembayaran Sewa"
            value={paymentScheme}
            onChange={(e) => setPaymentScheme(e.target.value)}
          >
            <option value="">Semua Skema</option>
            <option value="bulanan">Bulanan</option>
            <option value="tahunan">Tahunan</option>
          </Select>

          <label className="flex items-center gap-2.5 text-sm font-medium text-zinc-800 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-zinc-900"
            />
            Hanya tampilkan kos dengan kamar tersedia
          </label>

          {facilities.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-zinc-800">Fasilitas</p>
              <div className="flex flex-wrap gap-2">
                {facilities.map((f) => {
                  const active = selectedFacilityIds.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setSelectedFacilityIds((prev) =>
                          active ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                        )
                      }
                      className={cn(
                        "rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                        active
                          ? "bg-zinc-900 text-white"
                          : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                      )}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-zinc-100">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedCity("");
                setDistrictFilter("");
                setMinPrice("");
                setMaxPrice("");
                setPaymentScheme("");
                setOnlyAvailable(false);
                setSelectedFacilityIds([]);
              }}
            >
              Reset
            </Button>
            <Button size="sm" onClick={() => setFilterOpen(false)}>
              Terapkan Filter
            </Button>
          </div>
        </div>
      </Modal>
      </div>
    </div>
  );
}
