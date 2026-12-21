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
  Share2,
  ShieldCheck,
  CalendarDays,
  Flag,
  MessageSquareWarning,
  BadgeCheck,
  Play,
} from "lucide-react";
import { PhotoZoomLightbox } from "./photo-zoom-lightbox";
import { buildWhatsAppUrl, cn, formatDateID, formatRupiah } from "@/lib/utils";
import { clearOptimisticFavorite, recordOptimisticFavorite } from "@/lib/favorites-sync";
import type { Property, PropertyBrand, Room } from "@/types/database";
import type { PropertyReviewRow } from "@/app/api/reviews/route";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import { useToast } from "@/components/ui/toast";

interface PropertyDetailClientProps {
  initialProperty: Property;
  brand: PropertyBrand | null;
  initialRooms: Room[];
  initialReviews?: PropertyReviewRow[];
  initialIsFavorited: boolean;
  userId: string | null;
  initialUserName?: string;
  initialUserPhone?: string;
}

export function PropertyDetailClient({
  initialProperty,
  brand,
  initialRooms,
  initialReviews = [],
  initialIsFavorited,
  userId,
  initialUserName = "",
  initialUserPhone = "",
}: PropertyDetailClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [property] = React.useState<Property>(initialProperty);
  const [rooms] = React.useState<Room[]>(initialRooms);
  const [reviews, setReviews] = React.useState<PropertyReviewRow[]>(initialReviews);
  const [avgRating, setAvgRating] = React.useState<number>(Number(initialProperty.avg_rating ?? 0));
  const [reviewCount, setReviewCount] = React.useState<number>(Number(initialProperty.review_count ?? 0));
  const [isFavorited, setIsFavorited] = React.useState(initialIsFavorited);
  const [activePhotoIndex, setActivePhotoIndex] = React.useState(0);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  const [videoOpen, setVideoOpen] = React.useState(false);
  const [expandedDesc, setExpandedDesc] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"tentang" | "fasilitas" | "kamar" | "lokasi" | "ulasan">("tentang");
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const thumbRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const gestureRef = React.useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    lock: "none" | "x" | "y";
    lastDx: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    lock: "none",
    lastDx: 0,
  });

  const applyTrackTransform = (index: number, dxPx = 0, animate = false) => {
    const track = trackRef.current;
    if (!track) return;
    track.style.transition = animate
      ? "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)"
      : "none";
    track.style.transform = `translate3d(calc(${-index * 100}% + ${dxPx}px), 0, 0)`;
  };

  const scrollToPhoto = (idx: number) => {
    const clamped = Math.max(0, Math.min(idx, allPhotos.length - 1));
    setActivePhotoIndex(clamped);
    applyTrackTransform(clamped, 0, true);
    thumbRefs.current[clamped]?.scrollIntoView({
      behavior: "smooth",
      inline: "nearest",
      block: "nearest",
    });
  };

  const beginSwipe = (clientX: number, clientY: number) => {
    gestureRef.current = {
      active: true,
      startX: clientX,
      startY: clientY,
      startTime: performance.now(),
      lock: "none",
      lastDx: 0,
    };
    if (trackRef.current) {
      trackRef.current.style.transition = "none";
    }
  };

  const moveSwipe = (clientX: number, clientY: number) => {
    const g = gestureRef.current;
    if (!g.active) return;
    const dx = clientX - g.startX;
    const dy = clientY - g.startY;
    if (g.lock === "none") {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      g.lock = Math.abs(dy) > Math.abs(dx) * 1.15 ? "y" : "x";
    }
    if (g.lock !== "x") return;

    const atStart = activePhotoIndex === 0 && dx > 0;
    const atEnd = activePhotoIndex === allPhotos.length - 1 && dx < 0;
    const effectiveDx = atStart || atEnd ? dx * 0.28 : dx;
    g.lastDx = effectiveDx;
    applyTrackTransform(activePhotoIndex, effectiveDx, false);
  };

  const endSwipe = () => {
    const g = gestureRef.current;
    if (!g.active) return;
    g.active = false;
    if (g.lock === "none" && allPhotos.length > 0) {
      setLightboxOpen(true);
      return;
    }
    if (g.lock !== "x") return;

    const dt = Math.max(1, performance.now() - g.startTime);
    const velocity = Math.abs(g.lastDx) / dt;
    const width = trackRef.current?.clientWidth || 300;
    let targetIdx = activePhotoIndex;
    if (Math.abs(g.lastDx) > width * 0.14 || velocity > 0.25) {
      targetIdx = g.lastDx < 0 ? activePhotoIndex + 1 : activePhotoIndex - 1;
    }
    scrollToPhoto(targetIdx);
  };

  // Inquiry Modal
  const [inquiryOpen, setInquiryOpen] = React.useState(false);
  const [selectedRoom, setSelectedRoom] = React.useState<Room | null>(null);
  const [senderName, setSenderName] = React.useState(initialUserName);
  const [senderWhatsapp, setSenderWhatsapp] = React.useState(initialUserPhone);
  const [message, setMessage] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Booking Modal (Ajukan Sewa Langsung)
  const [bookingOpen, setBookingOpen] = React.useState(false);
  const [bookingRoomId, setBookingRoomId] = React.useState(initialRooms[0]?.id ?? "");
  const [bookingStartDate, setBookingStartDate] = React.useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [bookingDurationType, setBookingDurationType] = React.useState<"bulanan" | "tahunan">("bulanan");
  const [bookingDurationCount, setBookingDurationCount] = React.useState("1");
  const [bookingName, setBookingName] = React.useState(initialUserName);
  const [bookingWa, setBookingWa] = React.useState(initialUserPhone);
  const [bookingNotes, setBookingNotes] = React.useState("");
  const [bookingKtpImages, setBookingKtpImages] = React.useState<UploadedImageItem[]>([]);
  const [submittingBooking, setSubmittingBooking] = React.useState(false);

  // Report Modal (Laporkan Kos)
  const [reportOpen, setReportOpen] = React.useState(false);
  const [reportReason, setReportReason] = React.useState("Informasi atau harga tidak akurat");
  const [reportDetails, setReportDetails] = React.useState("");
  const [submittingReport, setSubmittingReport] = React.useState(false);

  // Complaint Modal (Komplain Penghuni ke Pemilik Kos)
  const [complaintOpen, setComplaintOpen] = React.useState(false);
  const [complaintRoomId, setComplaintRoomId] = React.useState("");
  const [complaintCategory, setComplaintCategory] = React.useState("Listrik & AC");
  const [complaintTitle, setComplaintTitle] = React.useState("");
  const [complaintName, setComplaintName] = React.useState(initialUserName);
  const [complaintWa, setComplaintWa] = React.useState(initialUserPhone);
  const [complaintDesc, setComplaintDesc] = React.useState("");
  const [submittingComplaint, setSubmittingComplaint] = React.useState(false);

  React.useEffect(() => {
    const applyProfile = (name: string, wa: string) => {
      if (name) {
        setSenderName((prev) => prev || name);
        setBookingName((prev) => prev || name);
        setComplaintName((prev) => prev || name);
      }
      if (wa) {
        setSenderWhatsapp((prev) => prev || wa);
        setBookingWa((prev) => prev || wa);
        setComplaintWa((prev) => prev || wa);
      }
    };

    if (typeof window !== "undefined") {
      try {
        const raw = window.sessionStorage.getItem("kostkita_profile_cache");
        if (raw) {
          const cached = JSON.parse(raw) as { fullName?: string; phone?: string };
          applyProfile(cached.fullName ?? "", cached.phone ?? "");
        }
      } catch {
        // Ignore storage errors
      }
    }

    const onProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ fullName?: string; phone?: string }>).detail;
      if (detail) applyProfile(detail.fullName ?? "", detail.phone ?? "");
    };
    window.addEventListener("kostkita:profile-updated", onProfileUpdated);
    return () => window.removeEventListener("kostkita:profile-updated", onProfileUpdated);
  }, []);

  const handleSendComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingComplaint(true);
    try {
      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: property.id,
          room_id: complaintRoomId || null,
          sender_name: complaintName,
          sender_whatsapp: complaintWa,
          category: complaintCategory,
          title: complaintTitle,
          description: complaintDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal mengirim komplain", description: data.error, type: "error" });
        return;
      }
      setComplaintOpen(false);
      setComplaintTitle("");
      setComplaintDesc("");
      toast({
        title: "Komplain terkirim ke pemilik kos",
        description: "Pemilik kos akan meninjau dan menindaklanjuti keluhan kamu.",
        type: "success",
      });
    } finally {
      setSubmittingComplaint(false);
    }
  };

  const openBookingModal = (room?: Room) => {
    if (property.is_demo) {
      toast({
        title: "Hanya Contoh, Tidak Untuk Dipesan",
        description: "Properti demo ini hanya sebagai contoh tampilan dan tidak menerima pemesanan.",
        type: "info",
      });
      return;
    }
    if (room) setBookingRoomId(room.id);
    else if (!bookingRoomId && rooms[0]) setBookingRoomId(rooms[0].id);
    setBookingOpen(true);
  };

  const handleSendBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingBooking(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: property.id,
          room_id: bookingRoomId,
          applicant_name: bookingName,
          applicant_whatsapp: bookingWa,
          start_date: bookingStartDate,
          duration_type: bookingDurationType,
          duration_count: Number(bookingDurationCount),
          notes: bookingNotes,
          ktp_image_url: bookingKtpImages[0]?.image_url ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal mengirim pengajuan", description: data.error, type: "error" });
        return;
      }
      setBookingOpen(false);
      setBookingNotes("");
      setBookingKtpImages([]);
      toast({
        title: "Pengajuan sewa terkirim!",
        description: "Pemilik kos akan meninjau pengajuanmu. Cek jadwal di halaman Profil.",
        type: "success",
      });
    } finally {
      setSubmittingBooking(false);
    }
  };

  // Review Modal (Ulasan & Rating Penghuni)
  const [reviewOpen, setReviewOpen] = React.useState(false);
  const [reviewRating, setReviewRating] = React.useState(5);
  const [reviewRoomName, setReviewRoomName] = React.useState("");
  const [reviewComment, setReviewComment] = React.useState("");
  const [submittingReview, setSubmittingReview] = React.useState(false);

  const openReviewModal = () => {
    if (!userId) {
      toast({
        title: "Masuk untuk memberi ulasan",
        description: "Mengarahkan ke halaman login...",
        type: "info",
      });
      router.push(`/login?next=${encodeURIComponent(`/kos/${property.slug}`)}`);
      return;
    }
    setReviewOpen(true);
  };

  const handleSendReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: property.id,
          rating: reviewRating,
          room_name: reviewRoomName,
          comment: reviewComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal mengirim ulasan", description: data.error, type: "error" });
        return;
      }
      if (data.reviews) setReviews(data.reviews);
      if (typeof data.avg_rating === "number") setAvgRating(data.avg_rating);
      if (typeof data.review_count === "number") setReviewCount(data.review_count);
      setReviewOpen(false);
      setReviewComment("");
      setActiveTab("ulasan");
      toast({
        title: "Ulasan berhasil disimpan",
        description: "Terima kasih sudah berbagi pengalaman menghuni kos ini!",
        type: "success",
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSendReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReport(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: property.id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      if (!res.ok) {
        toast({ title: "Gagal mengirim laporan", type: "error" });
        return;
      }
      setReportOpen(false);
      setReportDetails("");
      toast({
        title: "Laporan diterima",
        description: "Tim Super Admin akan segera meninjau laporan kamu.",
        type: "success",
      });
    } finally {
      setSubmittingReport(false);
    }
  };

  const allPhotos = React.useMemo(() => {
    const propImgs = (property.property_images ?? []).map((i) => i.image_url);
    const roomImgs = rooms.flatMap((r) => (r.room_images ?? []).map((ri) => ri.image_url));
    return Array.from(new Set([...propImgs, ...roomImgs]));
  }, [property.property_images, rooms]);

  const syncReviews = React.useCallback(async () => {
    try {
      const res = await fetch(`/api/reviews?property_id=${encodeURIComponent(property.id)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.reviews)) {
        const list = data.reviews as PropertyReviewRow[];
        setReviews(list);
        setReviewCount(list.length);
        if (list.length > 0) {
          const avg = list.reduce((sum, r) => sum + Number(r.rating), 0) / list.length;
          setAvgRating(Math.round(avg * 10) / 10);
        }
      }
    } catch {
      // ignore
    }
  }, [property.id]);

  // Live SSE + Polling sync for Vercel serverless & mobile
  React.useEffect(() => {
    const es = new EventSource("/api/realtime/stream");
    es.onmessage = async (e) => {
      try {
        const evt = JSON.parse(e.data);
        if (["rooms", "marketplace"].includes(evt.topic)) {
          void syncReviews();
          router.refresh();
        }
      } catch {
        // ignore
      }
    };
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void syncReviews();
      }
    }, 20000);
    const onFocus = () => void syncReviews();
    window.addEventListener("focus", onFocus);
    return () => {
      es.close();
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [router, syncReviews]);

  const handleToggleFavorite = async () => {
    if (!userId) {
      toast({
        title: "Masuk diperlukan",
        description: "Mengarahkan ke halaman login...",
        type: "info",
      });
      router.push(`/login?next=${encodeURIComponent(`/kos/${property.slug}`)}`);
      return;
    }
    const nextState = !isFavorited;
    setIsFavorited(nextState);
    recordOptimisticFavorite(property, nextState);
    try {
      const res = await fetch("/api/marketplace/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ property_id: property.id }),
        keepalive: true,
      });
      if (!res.ok) {
        recordOptimisticFavorite(property, !nextState);
        setIsFavorited(!nextState);
        return;
      }
      clearOptimisticFavorite(property.id);
      router.refresh();
    } catch {
      recordOptimisticFavorite(property, !nextState);
      setIsFavorited(!nextState);
    }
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

  // Share Modal fallback (Desktop / WebView without navigator.share)
  const [shareOpen, setShareOpen] = React.useState(false);

  const handleShare = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    const shareText = "Cek detail & ketersediaan kamar kos ini di KostKita:";
    const rawCover = allPhotos[0] || "/images/hero-kost.jpg";
    const coverImageUrl = rawCover.startsWith("http")
      ? rawCover
      : `${typeof window !== "undefined" ? window.location.origin : "https://kostkitaid-nu.vercel.app"}${
          rawCover.startsWith("/") ? rawCover : `/${rawCover}`
        }`;

    const androidBridge =
      typeof window !== "undefined"
        ? (
            window as unknown as {
              AndroidShare?: {
                shareText: (t: string, m: string, u: string, img?: string) => void;
              };
            }
          ).AndroidShare
        : undefined;

    if (androidBridge?.shareText) {
      androidBridge.shareText(property.title, shareText, shareUrl, coverImageUrl);
      return;
    }

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: property.title,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }

    setShareOpen(true);
  };

  const handleCopyShareLink = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ title: "Link kos disalin", description: "Siap dibagikan ke teman!", type: "success" });
    } catch {
      toast({ title: "Salin link di kolom tersedia", type: "info" });
    }
  };

  const accent = brand?.primary_color || "#0F5BFF";

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-28 lg:pb-14">
      {/* Top Hero Image Carousel */}
      <div className="relative mx-auto max-w-6xl sm:pt-4 sm:px-6">
        <div className="relative mx-auto w-full aspect-[4/3] sm:aspect-[16/10] max-h-[75vh] overflow-hidden bg-slate-100 sm:rounded-3xl shadow-sm">
          {allPhotos.length > 0 ? (
            <div
              className="h-full w-full overflow-hidden touch-pan-y cursor-grab active:cursor-grabbing select-none"
              onTouchStart={(e) => {
                if (e.touches.length !== 1) return;
                beginSwipe(e.touches[0].clientX, e.touches[0].clientY);
              }}
              onTouchMove={(e) => {
                if (e.touches.length !== 1) return;
                moveSwipe(e.touches[0].clientX, e.touches[0].clientY);
              }}
              onTouchEnd={() => endSwipe()}
              onTouchCancel={() => endSwipe()}
              onPointerDown={(e) => {
                if (e.pointerType !== "mouse" || e.button !== 0) return;
                beginSwipe(e.clientX, e.clientY);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore
                }
              }}
              onPointerMove={(e) => {
                if (e.pointerType !== "mouse") return;
                moveSwipe(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (e.pointerType !== "mouse") return;
                try {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore
                }
                endSwipe();
              }}
              onPointerCancel={(e) => {
                if (e.pointerType !== "mouse") return;
                endSwipe();
              }}
            >
              <div
                ref={trackRef}
                className="flex h-full w-full will-change-transform"
                style={{ transform: `translate3d(${-activePhotoIndex * 100}%, 0, 0)` }}
              >
                {allPhotos.map((url, idx) => (
                  <div
                    key={`${url}-${idx}`}
                    className="h-full w-full shrink-0"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`${property.title} - Foto ${idx + 1}`}
                      draggable={false}
                      className="block h-full w-full object-cover select-none"
                    />
                  </div>
                ))}
              </div>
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

          {property.is_demo && (
            <div className="pointer-events-none absolute top-16 left-4 z-10 rounded-full bg-amber-500 px-3.5 py-1.5 shadow-md ring-2 ring-white/80">
              <span className="text-xs font-extrabold text-slate-950">
                Hanya Contoh,Tidak Untuk di pesan
              </span>
            </div>
          )}

          {property.video_url && (
            <button
              type="button"
              onClick={() => setVideoOpen(true)}
              className="absolute bottom-9 left-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm hover:bg-black/85 active:scale-95 transition-transform cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              Video Tour
            </button>
          )}

          {/* Top Floating Controls */}
          <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between pointer-events-none">
            <button
              type="button"
              onClick={() => {
                const hasInternalHistory =
                  typeof window !== "undefined" &&
                  window.history.length > 1 &&
                  document.referrer.startsWith(window.location.origin);
                if (hasInternalHistory) {
                  router.back();
                } else {
                  router.push("/");
                }
              }}
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-zinc-900 shadow-md hover:bg-white active:scale-95 transition-transform cursor-pointer touch-manipulation"
              aria-label="Kembali"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleShare()}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-md hover:bg-white active:scale-95 transition-transform cursor-pointer touch-manipulation"
                aria-label="Bagikan"
              >
                <Share2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleFavorite}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-slate-900 shadow-md hover:bg-white active:scale-95 transition-transform cursor-pointer touch-manipulation"
                aria-label="Favorit"
              >
                <Heart
                  className={cn(
                    "h-5 w-5",
                    isFavorited ? "fill-red-500 text-red-500" : "text-slate-700"
                  )}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2-Column Content + Sticky Booking Sidebar */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6 -mt-5 sm:mt-6 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Main Content */}
          <div className="lg:col-span-8 rounded-3xl bg-white p-5 sm:p-7 shadow-[0_8px_30px_rgba(15,23,42,0.05)] border border-slate-100">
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
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">{property.title}</h1>
                {property.is_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#0F5BFF] border border-blue-200">
                    <BadgeCheck className="h-3.5 w-3.5" />
                    Terverifikasi
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-sm text-zinc-500">
                <MapPin className="h-4 w-4 shrink-0" />
                <span>
                  {property.address}, {property.district}, {property.city}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {avgRating > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab("ulasan")}
                  className="cursor-pointer"
                >
                  <Badge variant="outline" className="py-1 px-3 hover:border-amber-300">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>{avgRating.toFixed(1)}</span>
                    <span className="text-zinc-400">({reviewCount})</span>
                  </Badge>
                </button>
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
            <div className="mt-3.5 flex items-center gap-2.5 overflow-x-auto no-scrollbar py-2 px-1.5">
              {allPhotos.map((url, idx) => (
                <button
                  key={`${url}-thumb-${idx}`}
                  ref={(el) => {
                    thumbRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => scrollToPhoto(idx)}
                  className={cn(
                    "relative h-16 w-20 shrink-0 overflow-hidden rounded-2xl border-2 transition-transform duration-100 cursor-pointer",
                    activePhotoIndex === idx
                      ? "border-[#0F5BFF] scale-105 shadow-sm"
                      : "border-transparent opacity-75 hover:opacity-100"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Galeri ${idx + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* 3-Box Key Highlights (Matches Reference Spec Strip) */}
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 text-center sm:text-left">
              <p className="text-[11px] text-slate-400 font-medium">Tipe Kos</p>
              <p className="mt-0.5 text-xs sm:text-sm font-bold text-slate-900 capitalize">
                {property.kost_type}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 text-center sm:text-left">
              <p className="text-[11px] text-slate-400 font-medium">Ketersediaan</p>
              <p className="mt-0.5 text-xs sm:text-sm font-bold text-slate-900">
                {property.available_rooms} / {property.total_rooms} Kamar
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3 text-center sm:text-left">
              <p className="text-[11px] text-slate-400 font-medium">Pembayaran</p>
              <p className="mt-0.5 text-xs sm:text-sm font-bold text-slate-900 capitalize">
                {property.payment_scheme}
              </p>
            </div>
          </div>

          {/* Section Tabs */}
          <div className="mt-6 flex items-center gap-6 border-b border-slate-100 text-sm font-semibold overflow-x-auto no-scrollbar">
            {[
              { id: "tentang", label: "Tentang" },
              { id: "fasilitas", label: "Fasilitas" },
              { id: "kamar", label: `Kamar (${rooms.length})` },
              { id: "lokasi", label: "Lokasi" },
              { id: "ulasan", label: `Ulasan (${reviews.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={cn(
                  "pb-3 border-b-2 transition-colors whitespace-nowrap cursor-pointer",
                  activeTab === tab.id
                    ? "border-[#0F5BFF] text-[#0F5BFF]"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Description & Rules */}
          {activeTab === "tentang" && (
            <div id="tentang-kos" className="mt-5 space-y-5">
              <div className="space-y-2">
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

              {property.rules && (
                <div className="space-y-2 border-t border-zinc-100 pt-5">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-zinc-700" />
                    <h2 className="text-base font-bold text-zinc-900">Peraturan Kos</h2>
                  </div>
                  <p className="text-sm text-zinc-600 whitespace-pre-line">{property.rules}</p>
                </div>
              )}
            </div>
          )}

          {/* Facilities */}
          {activeTab === "fasilitas" && (
            <div id="fasilitas-kos" className="mt-5 space-y-3">
              <h2 className="text-base font-bold text-zinc-900">Fasilitas Umum</h2>
              {property.property_facilities && property.property_facilities.length > 0 ? (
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
              ) : (
                <p className="text-sm text-zinc-500">Belum ada fasilitas umum yang ditambahkan.</p>
              )}
            </div>
          )}

          {/* Room List (Live Synced!) */}
          {activeTab === "kamar" && (
          <div id="pilihan-kamar" className="mt-5 space-y-3">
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
          )}

          {/* Location Map Link */}
          {activeTab === "lokasi" && (
            <div id="lokasi-kos" className="mt-5 space-y-2">
              <h2 className="text-base font-bold text-slate-900">Lokasi</h2>
              <p className="text-sm text-slate-600">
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
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <MapPin className="h-4 w-4 text-[#0F5BFF]" />
                Buka di Google Maps
              </a>
            </div>
          )}

          {/* Ulasan & Rating Asli Penghuni */}
          {activeTab === "ulasan" && (
            <div id="ulasan-kos" className="mt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 font-extrabold text-lg">
                    {reviews.length > 0
                      ? (
                          reviews.reduce((acc, r) => acc + Number(r.rating), 0) /
                          reviews.length
                        ).toFixed(1)
                      : avgRating > 0
                      ? avgRating.toFixed(1)
                      : "0.0"}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">Rating &amp; Ulasan Penghuni</p>
                    <p className="text-xs text-slate-500">
                      {reviews.length} ulasan tertulis · Skor rata-rata {avgRating.toFixed(1)} / 5
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={openReviewModal}
                  className="rounded-full"
                >
                  <Star className="h-3.5 w-3.5" />
                  Tulis Ulasan
                </Button>
              </div>

              {reviews.length === 0 ? (
                <p className="text-sm text-zinc-500">
                  Belum ada ulasan tertulis untuk kos ini. Jadilah penghuni pertama yang membagikan pengalaman!
                </p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl border border-slate-100 bg-white p-4 space-y-2 shadow-2xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {rev.reviewer_name}
                          </span>
                          {rev.is_verified_tenant && (
                            <Badge variant="success">Penghuni Terverifikasi</Badge>
                          )}
                          {rev.room_name && (
                            <span className="text-xs text-slate-500">· {rev.room_name}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={cn(
                                "h-3.5 w-3.5",
                                star <= rev.rating
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-slate-200"
                              )}
                            />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">{rev.comment}</p>
                      {rev.owner_reply && (
                        <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 border border-slate-100">
                          <span className="font-bold">Balasan Pemilik Kos: </span>
                          {rev.owner_reply}
                        </div>
                      )}
                      <p className="text-[11px] text-slate-400">
                        {formatDateID(rev.created_at)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="mt-6 border-t border-slate-100 pt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setComplaintOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
            >
              <MessageSquareWarning className="h-3.5 w-3.5" />
              Komplain ke Pemilik Kos
            </button>
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5" />
              Laporkan Kos
            </button>
          </div>
          </div>

          {/* Right Desktop Sticky Booking / Inquiry Card */}
          <aside className="hidden lg:block lg:col-span-4 sticky top-6">
            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_16px_45px_rgba(15,23,42,0.08)] space-y-5">
              <div>
                <p className="text-xs font-medium text-slate-400">Harga sewa mulai dari</p>
                <p className="mt-1 text-2xl font-extrabold text-[#0F5BFF]">
                  {property.min_price > 0 ? formatRupiah(property.min_price) : "Hubungi Pemilik"}
                  {property.min_price > 0 && (
                    <span className="text-sm font-normal text-slate-500"> /bulan</span>
                  )}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 space-y-2 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Status Kamar</span>
                  <span className="font-bold text-slate-900">
                    {property.available_rooms > 0
                      ? `${property.available_rooms} Kamar Tersedia`
                      : "Saat Ini Penuh"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Skema Bayar</span>
                  <span className="font-bold text-slate-900 capitalize">{property.payment_scheme}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                {property.is_demo && (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                    Hanya Contoh, Tidak Untuk Dipesan — Properti ini hanya contoh tampilan.
                  </div>
                )}
                <Button
                  size="lg"
                  style={property.is_demo ? undefined : { backgroundColor: accent }}
                  onClick={() => openBookingModal()}
                  disabled={Boolean(property.is_demo) || rooms.length === 0}
                  className="w-full gap-2 rounded-full shadow-md shadow-blue-500/25 disabled:opacity-60"
                >
                  <CalendarDays className="h-4 w-4" />
                  {property.is_demo ? "Hanya Contoh (Tidak Dipesan)" : "Ajukan Sewa Kamar"}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => openWhatsAppInquiry()}
                  className="w-full gap-2 rounded-full"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat Pemilik via WA
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => void handleShare()}
                  className="w-full gap-2 rounded-full text-slate-600"
                >
                  <Share2 className="h-4 w-4" />
                  Bagikan Link Kos
                </Button>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-2 text-xs text-slate-500">
                <p className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                  Terhubung langsung ke pemilik kos
                </p>
                <p className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-[#0F5BFF] shrink-0" />
                  Bisa tanya jadwal survei lokasi
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Sticky Bottom Action Bar (Mobile & Tablet) */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md px-4 py-3 lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] text-slate-500">Harga mulai</p>
            <p className="text-base sm:text-lg font-extrabold text-[#0F5BFF] whitespace-nowrap">
              {property.min_price > 0 ? formatRupiah(property.min_price) : "Hubungi Pemilik"}
              {property.min_price > 0 && (
                <span className="text-xs font-normal text-slate-500"> /bln</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => openWhatsAppInquiry()}
              aria-label="Chat Pemilik"
              className="h-11 w-11 p-0 rounded-full shrink-0 touch-manipulation"
            >
              <MessageCircle className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="lg"
              style={property.is_demo ? undefined : { backgroundColor: brand?.primary_color || "#0F5BFF" }}
              onClick={() => openBookingModal()}
              disabled={Boolean(property.is_demo) || rooms.length === 0}
              className="h-11 gap-2 rounded-full px-4 sm:px-5 whitespace-nowrap shrink-0 shadow-md shadow-blue-500/25 touch-manipulation disabled:opacity-60"
            >
              <CalendarDays className="h-4 w-4 shrink-0" />
              <span>{property.is_demo ? "Hanya Contoh" : "Ajukan Sewa"}</span>
            </Button>
          </div>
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

      {/* Booking Modal */}
      <Modal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        title="Ajukan Sewa Kamar"
        description="Pilih tanggal mulai masuk dan durasi sewa untuk dikirim langsung ke pemilik kos."
      >
        <form onSubmit={handleSendBooking} className="space-y-4">
          <Select
            label="Pilih Kamar"
            value={bookingRoomId}
            onChange={(e) => setBookingRoomId(e.target.value)}
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} — {formatRupiah(r.monthly_price)}/bln ({r.is_available ? "Tersedia" : "Terisi"})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Tanggal Mulai Masuk"
              type="date"
              required
              value={bookingStartDate}
              onChange={(e) => setBookingStartDate(e.target.value)}
            />
            <Select
              label="Skema Durasi"
              value={bookingDurationType}
              onChange={(e) => setBookingDurationType(e.target.value as "bulanan" | "tahunan")}
            >
              <option value="bulanan">Bulanan</option>
              <option value="tahunan">Tahunan</option>
            </Select>
            <Input
              label={bookingDurationType === "tahunan" ? "Jumlah Tahun" : "Jumlah Bulan"}
              type="number"
              min={1}
              max={24}
              required
              value={bookingDurationCount}
              onChange={(e) => setBookingDurationCount(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nama Lengkap"
              required
              placeholder="Siti Rahma"
              value={bookingName}
              onChange={(e) => setBookingName(e.target.value)}
            />
            <Input
              label="Nomor WhatsApp"
              required
              placeholder="081234567890"
              value={bookingWa}
              onChange={(e) => setBookingWa(e.target.value)}
            />
          </div>

          <Textarea
            label="Catatan untuk Pemilik (Opsional)"
            rows={2}
            placeholder="Contoh: Rencana pindahan sore hari."
            value={bookingNotes}
            onChange={(e) => setBookingNotes(e.target.value)}
          />

          {userId ? (
            <ImageUploader
              bucket="kost-media"
              folderPrefix={`ktp-bookings/${userId}`}
              images={bookingKtpImages}
              onChange={setBookingKtpImages}
              multiple={false}
              label="Foto KTP / Identitas Jaminan"
              helperText="Dikirim aman ke pemilik kos sebagai jaminan. Otomatis terhapus saat kamu keluar dari kos."
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              <Link
                href={`/login?next=${encodeURIComponent(`/kos/${property.slug}`)}`}
                className="font-semibold text-[#0F5BFF] hover:underline"
              >
                Masuk ke akun
              </Link>{" "}
              jika ingin melampirkan Foto KTP sebagai jaminan pengajuan sewa.
            </div>
          )}

          <Button type="submit" className="w-full" isLoading={submittingBooking}>
            Kirim Pengajuan Sewa
          </Button>
        </form>
      </Modal>

      {/* Report Modal */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Laporkan Kos Ini"
        description="Bantu kami menjaga akurasi dan keamanan informasi kos."
      >
        <form onSubmit={handleSendReport} className="space-y-4">
          <Select
            label="Alasan Laporan"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
          >
            <option value="Informasi atau harga tidak akurat">Informasi atau harga tidak akurat</option>
            <option value="Foto tidak sesuai kondisi asli">Foto tidak sesuai kondisi asli</option>
            <option value="Indikasi penipuan / spam">Indikasi penipuan / spam</option>
            <option value="Lainnya">Lainnya</option>
          </Select>
          <Textarea
            label="Detail Laporan"
            rows={3}
            required
            placeholder="Jelaskan masalah yang kamu temukan..."
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
          />
          <Button type="submit" variant="danger" className="w-full" isLoading={submittingReport}>
            Kirim Laporan ke Admin
          </Button>
        </form>
      </Modal>

      {/* Complaint Modal (Komplain ke Pemilik Kos) */}
      <Modal
        open={complaintOpen}
        onClose={() => setComplaintOpen(false)}
        title="Komplain ke Pemilik Kos"
        description={`Keluhan langsung diteruskan ke pengelola ${property.title}.`}
      >
        <form onSubmit={handleSendComplaint} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Kamar (Opsional)"
              value={complaintRoomId}
              onChange={(e) => setComplaintRoomId(e.target.value)}
            >
              <option value="">Area Umum / Kos</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
            <Select
              label="Kategori Keluhan"
              value={complaintCategory}
              onChange={(e) => setComplaintCategory(e.target.value)}
            >
              <option value="Listrik & AC">Listrik &amp; AC</option>
              <option value="Air & Sanitasi">Air &amp; Sanitasi</option>
              <option value="Wi-Fi & Internet">Wi-Fi &amp; Internet</option>
              <option value="Kebersihan & Fasilitas">Kebersihan &amp; Fasilitas</option>
              <option value="Keamanan & Lainnya">Keamanan &amp; Lainnya</option>
            </Select>
          </div>

          <Input
            label="Judul Keluhan"
            required
            placeholder="Contoh: AC kamar tidak dingin sejak kemarin"
            value={complaintTitle}
            onChange={(e) => setComplaintTitle(e.target.value)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nama Lengkap"
              required
              placeholder="Siti Rahma"
              value={complaintName}
              onChange={(e) => setComplaintName(e.target.value)}
            />
            <Input
              label="Nomor WhatsApp"
              required
              placeholder="081234567890"
              value={complaintWa}
              onChange={(e) => setComplaintWa(e.target.value)}
            />
          </div>

          <Textarea
            label="Detail Keluhan"
            rows={3}
            required
            placeholder="Jelaskan kendala agar pemilik kos bisa segera menindaklanjuti..."
            value={complaintDesc}
            onChange={(e) => setComplaintDesc(e.target.value)}
          />

          <Button type="submit" className="w-full" isLoading={submittingComplaint}>
            Kirim Komplain ke Pemilik
          </Button>
        </form>
      </Modal>

      {/* Review Modal */}
      <Modal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title="Tulis Ulasan Kos"
        description={`Bagikan pengalamanmu tinggal di ${property.title}.`}
      >
        <form onSubmit={handleSendReview} className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">Pilih Rating Bintang</p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() =>
                    setReviewRating((prev) => (prev === star && star > 1 ? star - 1 : star))
                  }
                  className="p-1 cursor-pointer transition-transform active:scale-95"
                  aria-label={`${star} bintang`}
                >
                  <Star
                    className={cn(
                      "h-7 w-7",
                      star <= reviewRating
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-300"
                    )}
                  />
                </button>
              ))}
              <span className="ml-2 text-sm font-bold text-slate-700">{reviewRating} / 5</span>
            </div>
          </div>

          <Select
            label="Kamar yang Ditempati (Opsional)"
            value={reviewRoomName}
            onChange={(e) => setReviewRoomName(e.target.value)}
          >
            <option value="">Umum / Tidak menyebutkan kamar</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.name}>
                {r.name}
              </option>
            ))}
          </Select>

          <Textarea
            label="Ulasan Kamu"
            rows={3}
            required
            minLength={5}
            placeholder="Ceritakan kebersihan, kenyamanan, fasilitas, dan respon pemilik kos..."
            value={reviewComment}
            onChange={(e) => setReviewComment(e.target.value)}
          />

          <Button type="submit" className="w-full" isLoading={submittingReview}>
            Kirim Ulasan
          </Button>
        </form>
      </Modal>

      {/* Share Modal */}
      <Modal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Bagikan Info Kos"
        description={property.title}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Cek ${property.title} (${property.city}) di KostKita: ${
                  typeof window !== "undefined" ? window.location.href : ""
                }`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(
                typeof window !== "undefined" ? window.location.href : ""
              )}&text=${encodeURIComponent(`Cek ${property.title} di KostKita`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-2xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-600"
            >
              <Share2 className="h-4 w-4" />
              Telegram
            </a>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={typeof window !== "undefined" ? window.location.href : ""}
              onFocus={(e) => e.currentTarget.select()}
              className="h-10 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700"
            />
            <Button type="button" size="sm" onClick={() => void handleCopyShareLink()}>
              Salin Link
            </Button>
          </div>
        </div>
      </Modal>

      {lightboxOpen && allPhotos.length > 0 && (
        <PhotoZoomLightbox
          photos={allPhotos}
          initialIndex={activePhotoIndex}
          title={property.title}
          onClose={() => setLightboxOpen(false)}
        />
      )}

      {videoOpen && property.video_url && (
        <Modal
          open={videoOpen}
          onClose={() => setVideoOpen(false)}
          title={`Video Tour — ${property.title}`}
          maxWidthClass="max-w-2xl"
        >
          {(() => {
            const vUrl = property.video_url;
            const ytMatch = vUrl.match(
              /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/
            );
            if (ytMatch?.[1]) {
              return (
                <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0`}
                    title={`Video Tour ${property.title}`}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full"
                  />
                </div>
              );
            }
            return (
              <video
                src={vUrl}
                controls
                playsInline
                autoPlay
                preload="metadata"
                className="w-full max-h-[75vh] rounded-2xl bg-black"
              />
            );
          })()}
        </Modal>
      )}
    </div>
  );
}
