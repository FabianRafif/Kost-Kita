"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Star,
  DoorOpen,
  MessageCircle,
  CheckCircle2,
  ExternalLink,
  Bath,
  Maximize2,
  ShieldAlert,
} from "lucide-react";
import { buildWhatsAppUrl, cn, formatRupiah } from "@/lib/utils";
import type { Property, PropertyBrand, Room } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface PropertyDetailClientProps {
  initialProperty: Property;
  brand: PropertyBrand | null;
  initialRooms: Room[];
  initialIsFavorited: boolean;
  userId: string | null;
}

export function PropertyDetailClient({
  initialProperty,
  brand,
  initialRooms,
  initialIsFavorited,
  userId,
}: PropertyDetailClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [property] = React.useState<Property>(initialProperty);
  const [rooms] = React.useState<Room[]>(initialRooms);
  const [isFavorited, setIsFavorited] = React.useState(initialIsFavorited);
  const [activePhotoIndex, setActivePhotoIndex] = React.useState(0);
  const [expandedDesc, setExpandedDesc] = React.useState(false);
  const [frameSize, setFrameSize] = React.useState<{ width: number; height: number } | null>(null);
  const carouselRef = React.useRef<HTMLDivElement | null>(null);
  const imgRefs = React.useRef<(HTMLImageElement | null)[]>([]);
  const dragState = React.useRef<{ active: boolean; startX: number; scrollLeft: number }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
  });

  const syncFrameToIndex = React.useCallback((idx: number) => {
    const img = imgRefs.current[idx];
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    const maxW = Math.min(1024, window.innerWidth);
    const maxH = Math.round(window.innerHeight * 0.78);
    const scale = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
    setFrameSize({
      width: Math.round(img.naturalWidth * scale),
      height: Math.round(img.naturalHeight * scale),
    });
  }, []);

  React.useEffect(() => {
    syncFrameToIndex(activePhotoIndex);
    const onResize = () => syncFrameToIndex(activePhotoIndex);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [activePhotoIndex, syncFrameToIndex]);

  const scrollToPhoto = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(idx, allPhotos.length - 1));
    setActivePhotoIndex(clamped);
    syncFrameToIndex(clamped);
    requestAnimationFrame(() => {
      if (carouselRef.current) {
        carouselRef.current.scrollTo({
          left: clamped * carouselRef.current.clientWidth,
          behavior: "smooth",
        });
      }
    });
  };

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activePhotoIndex && idx >= 0 && idx < allPhotos.length) {
      setActivePhotoIndex(idx);
      syncFrameToIndex(idx);
    }
  };

  // Inquiry Modal
  const [inquiryOpen, setInquiryOpen] = React.useState(false);
  const [selectedRoom, setSelectedRoom] = React.useState<Room | null>(null);
  const [senderName, setSenderName] = React.useState("");
  const [senderWhatsapp, setSenderWhatsapp] = React.useState("");
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const allPhotos = React.useMemo(() => {
    const propImgs = (property.property_images ?? []).map((i) => i.image_url);
    const roomImgs = rooms.flatMap((r) => (r.room_images ?? []).map((ri) => ri.image_url));
    return Array.from(new Set([...propImgs, ...roomImgs]));
  }, [property.property_images, rooms]);

  // Live SSE room & property sync
  React.useEffect(() => {
    const es = new EventSource("/api/realtime/stream");
    es.onmessage = async (e) => {
      try {
        const evt = JSON.parse(e.data);
        if (["rooms", "marketplace"].includes(evt.topic)) {
          router.refresh();
        }
      } catch {
        // ignore
      }
    };
    return () => es.close();
  }, [router]);

  const handleToggleFavorite = async () => {
    if (!userId) {
      toast({
        title: "Masuk diperlukan",
        description: "Silakan login untuk menyimpan kos favorit.",
        type: "info",
      });
      return;
    }
    setIsFavorited((prev) => !prev);
    await fetch("/api/marketplace/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ property_id: property.id }),
    });
  };

  const openWhatsAppInquiry = (room?: Room) => {
    setSelectedRoom(room ?? null);
    setMessage(
      room
        ? `Halo, saya tertarik dengan kamar "${room.name}" di ${property.title}. Apakah masih tersedia?`
        : `Halo, saya tertarik dengan ${property.title}. Boleh tanya info ketersediaan kamarnya?`
    );
    setInquiryOpen(true);
  };

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: property.id,
          room_id: selectedRoom?.id ?? null,
          sender_name: senderName,
          sender_whatsapp: senderWhatsapp,
          message,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: "Gagal mengirim", description: err.error, type: "error" });
        return;
      }

      const ownerWa = brand?.whatsapp_number || "";
      if (ownerWa) {
        window.open(buildWhatsAppUrl(ownerWa, message), "_blank", "noopener,noreferrer");
      }
      setInquiryOpen(false);
      toast({
        title: "Pesan terkirim",
        description: "Data ketertarikan kamu juga dicatat untuk pemilik kos.",
        type: "success",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const accent = brand?.primary_color || "#18181B";

  return (
    <div className="min-h-screen bg-zinc-50 pb-28">
      {/* Top Hero Image Carousel (Swipeable + frame hugs exact client photo aspect ratio) */}
      <div className="relative mx-auto max-w-5xl">
        <div
          className="relative mx-auto w-full overflow-hidden bg-zinc-100 sm:rounded-b-3xl transition-[width,height] duration-300"
          style={
            frameSize
              ? { width: `${frameSize.width}px`, height: `${frameSize.height}px`, maxWidth: "100%" }
              : undefined
          }
        >
          {allPhotos.length > 0 ? (
            <div
              ref={carouselRef}
              onScroll={handleCarouselScroll}
              onPointerDown={(e) => {
                const el = carouselRef.current;
                if (!el) return;
                dragState.current = {
                  active: true,
                  startX: e.clientX,
                  scrollLeft: el.scrollLeft,
                };
              }}
              onPointerMove={(e) => {
                if (!dragState.current.active || !carouselRef.current) return;
                const dx = e.clientX - dragState.current.startX;
                carouselRef.current.scrollLeft = dragState.current.scrollLeft - dx;
              }}
              onPointerUp={() => {
                dragState.current.active = false;
              }}
              onPointerLeave={() => {
                dragState.current.active = false;
              }}
              className="flex h-full w-full overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar cursor-grab active:cursor-grabbing"
            >
              {allPhotos.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="h-full w-full shrink-0 snap-center"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={(el) => {
                      imgRefs.current[idx] = el;
                    }}
                    src={url}
                    alt={`${property.title} - Foto ${idx + 1}`}
                    draggable={false}
                    onLoad={() => {
                      if (idx === activePhotoIndex) syncFrameToIndex(idx);
                    }}
                    className="block h-full w-full object-cover select-none"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex aspect-[16/10] w-full items-center justify-center text-sm text-zinc-500">
              Foto properti belum tersedia
            </div>
          )}

          {/* Left / Right Slide Arrows */}
          {allPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => scrollToPhoto(activePhotoIndex - 1)}
                disabled={activePhotoIndex === 0}
                className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-white/90 text-zinc-900 shadow-md hover:bg-white disabled:opacity-35 cursor-pointer"
                aria-label="Foto sebelumnya"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollToPhoto(activePhotoIndex + 1)}
                disabled={activePhotoIndex === allPhotos.length - 1}
                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-white/90 text-zinc-900 shadow-md hover:bg-white disabled:opacity-35 cursor-pointer"
                aria-label="Foto berikutnya"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <span className="absolute bottom-9 right-4 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                {activePhotoIndex + 1} / {allPhotos.length}
              </span>
            </>
          )}

          {/* Top Floating Controls */}
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => router.back()}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-zinc-900 shadow-md hover:bg-white cursor-pointer"
              aria-label="Kembali"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={handleToggleFavorite}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-zinc-900 shadow-md hover:bg-white cursor-pointer"
              aria-label="Favorit"
            >
              <Heart
                className={cn(
                  "h-5 w-5",
                  isFavorited ? "fill-red-500 text-red-500" : "text-zinc-700"
                )}
              />
            </button>
          </div>
        </div>

        {/* Overlapping White Sheet (Matches reference detail screen) */}
        <div className="relative -mt-6 rounded-t-3xl bg-white px-5 pt-6 pb-10 shadow-sm sm:mx-4 sm:rounded-3xl sm:border sm:border-zinc-100">
          {/* Brand Chip */}
          {brand && (
            <Link
              href={`/kost/${brand.slug}`}
              className="mb-3 inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
            >
              {brand.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={brand.logo_url}
                  alt={brand.brand_name}
                  className="h-4 w-4 rounded-full object-cover"
                />
              )}
              <span>Dikelola oleh {brand.brand_name}</span>
              <ExternalLink className="h-3 w-3 text-zinc-400" />
            </Link>
          )}

          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">{property.title}</h1>
              <div className="mt-1.5 flex items-center gap-1.5 text-sm text-zinc-500">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>
                  {property.address}, {property.district}, {property.city}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {Number(property.avg_rating) > 0 && (
                <Badge variant="outline" className="py-1 px-3">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{Number(property.avg_rating).toFixed(1)}</span>
                  <span className="text-zinc-400">({property.review_count})</span>
                </Badge>
              )}
              <Badge variant={property.available_rooms > 0 ? "success" : "danger"}>
                {property.available_rooms > 0
                  ? `${property.available_rooms} Kamar Tersedia`
                  : "Kamar Penuh"}
              </Badge>
            </div>
          </div>

          {/* Horizontal Thumbnail Strip */}
          {allPhotos.length > 1 && (
            <div className="mt-5 flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {allPhotos.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => scrollToPhoto(idx)}
                  className={cn(
                    "relative h-16 w-20 shrink-0 overflow-hidden rounded-2xl border-2 transition-all cursor-pointer",
                    activePhotoIndex === idx
                      ? "border-[#0F5BFF] scale-105"
                      : "border-transparent opacity-75 hover:opacity-100"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Galeri ${idx + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Description */}
          <div className="mt-6 space-y-2 border-t border-zinc-100 pt-5">
            <h2 className="text-base font-bold text-zinc-900">Tentang Kos</h2>
            <p className={cn("text-sm text-zinc-600 leading-relaxed whitespace-pre-line", !expandedDesc && "line-clamp-3")}>
              {property.description}
            </p>
            {property.description.length > 180 && (
              <button
                type="button"
                onClick={() => setExpandedDesc((v) => !v)}
                className="text-xs font-semibold text-[#0F5BFF] hover:underline cursor-pointer"
              >
                {expandedDesc ? "Tampilkan lebih sedikit" : "Selengkapnya"}
              </button>
            )}
          </div>

          {/* Facilities */}
          {property.property_facilities && property.property_facilities.length > 0 && (
            <div className="mt-6 space-y-3 border-t border-zinc-100 pt-5">
              <h2 className="text-base font-bold text-zinc-900">Fasilitas Umum</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {property.property_facilities.map((pf) => (
                  <div
                    key={pf.facilities.id}
                    className="flex items-center gap-2 rounded-2xl border border-zinc-100 bg-zinc-50 px-3 py-2.5 text-xs font-medium text-zinc-800"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>{pf.facilities.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Room List (Live Synced!) */}
          <div className="mt-6 space-y-3 border-t border-zinc-100 pt-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-zinc-900">Pilihan Kamar ({rooms.length})</h2>
              <span className="text-xs text-zinc-500">Ketersediaan realtime</span>
            </div>

            {rooms.length === 0 ? (
              <p className="text-sm text-zinc-500">Belum ada data kamar yang ditambahkan.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {rooms.map((room) => {
                  const thumb =
                    room.room_images?.find((img) => img.is_primary)?.image_url ??
                    room.room_images?.[0]?.image_url;
                  return (
                    <div
                      key={room.id}
                      className="flex flex-col justify-between rounded-3xl border border-zinc-200 bg-white p-4 shadow-xs"
                    >
                      <div className="flex gap-3.5">
                        <div className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl bg-zinc-100">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumb} alt={room.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[11px] text-zinc-400">
                              <DoorOpen className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-zinc-900 truncate">{room.name}</h3>
                            <Badge variant={room.is_available ? "success" : "danger"}>
                              {room.is_available ? "Tersedia" : "Terisi"}
                            </Badge>
                          </div>
                          <p className="text-xs text-zinc-500 mt-0.5">{room.room_type}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-600">
                            <span className="inline-flex items-center gap-1">
                              <Maximize2 className="h-3.5 w-3.5" />
                              {room.size_sqm}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Bath className="h-3.5 w-3.5" />
                              KM {room.bathroom_type === "dalam" ? "Dalam" : "Luar"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                        <div>
                          <p className="text-sm font-bold text-zinc-900">
                            {formatRupiah(room.monthly_price)}
                            <span className="text-xs font-normal text-zinc-500"> /bln</span>
                          </p>
                          {room.yearly_price && room.yearly_price > 0 && (
                            <p className="text-[11px] text-zinc-500">
                              {formatRupiah(room.yearly_price)} /tahun
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          disabled={!room.is_available}
                          style={{ backgroundColor: room.is_available ? accent : undefined }}
                          onClick={() => openWhatsAppInquiry(room)}
                        >
                          Tanya Kamar
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Rules */}
          {property.rules && (
            <div className="mt-6 space-y-2 border-t border-zinc-100 pt-5">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-zinc-700" />
                <h2 className="text-base font-bold text-zinc-900">Peraturan Kos</h2>
              </div>
              <p className="text-sm text-zinc-600 whitespace-pre-line">{property.rules}</p>
            </div>
          )}

          {/* Location Map Link */}
          <div className="mt-6 space-y-2 border-t border-zinc-100 pt-5">
            <h2 className="text-base font-bold text-zinc-900">Lokasi</h2>
            <p className="text-sm text-zinc-600">
              {property.address}, {property.district}, {property.city} {property.province}
            </p>
            <a
              href={
                property.latitude && property.longitude
                  ? `https://www.google.com/maps?q=${property.latitude},${property.longitude}`
                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      `${property.address} ${property.district} ${property.city}`
                    )}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-2xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
            >
              <MapPin className="h-4 w-4" />
              Buka di Google Maps
            </a>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar (Matches House Rental Mobile App Design) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur-md px-4 py-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">Harga mulai</p>
            <p className="text-lg font-extrabold text-[#0F5BFF]">
              {property.min_price > 0 ? formatRupiah(property.min_price) : "Hubungi Pemilik"}
              {property.min_price > 0 && (
                <span className="text-xs font-normal text-slate-500"> /bln</span>
              )}
            </p>
          </div>
          <Button
            size="lg"
            style={{ backgroundColor: brand?.primary_color || "#0F5BFF" }}
            onClick={() => openWhatsAppInquiry()}
            className="gap-2 rounded-full px-6 shadow-md shadow-blue-500/25"
          >
            <MessageCircle className="h-4 w-4" />
            Hubungi via WhatsApp
          </Button>
        </div>
      </div>

      {/* Inquiry Modal */}
      <Modal
        open={inquiryOpen}
        onClose={() => setInquiryOpen(false)}
        title="Hubungi Pemilik Kos"
        description={selectedRoom ? `Kamar: ${selectedRoom.name}` : property.title}
      >
        <form onSubmit={handleSendInquiry} className="space-y-4">
          <Input
            label="Nama Kamu"
            required
            placeholder="Contoh: Rina Wijaya"
            value={senderName}
            onChange={(e) => setSenderName(e.target.value)}
          />
          <Input
            label="Nomor WhatsApp Kamu"
            required
            placeholder="081234567890"
            value={senderWhatsapp}
            onChange={(e) => setSenderWhatsapp(e.target.value)}
          />
          <Textarea
            label="Pesan"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <Button type="submit" className="w-full" isLoading={submitting}>
            Kirim & Lanjut ke WhatsApp
          </Button>
        </form>
      </Modal>
    </div>
  );
}
