"use client";

import * as React from "react";
import { Megaphone, MessageCircle, Bell, Radio, Eye, EyeOff, Plus, Pencil, Trash2, ImageIcon } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/utils";
import type { AdBannerItem, PromoConfig, RunningTextConfig } from "@/app/api/marketplace/promo/route";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Input, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import { useToast } from "@/components/ui/toast";

interface MitraContact {
  id: string;
  user_id: string;
  business_name: string;
  whatsapp_number: string;
  city: string;
  email: string;
}

export default function AdminPromoPage() {
  const { toast } = useToast();
  const [loading, setLoading] = React.useState(true);

  const [rtActive, setRtActive] = React.useState(true);
  const [rtText, setRtText] = React.useState("");
  const [savingRt, setSavingRt] = React.useState(false);

  const [promo, setPromo] = React.useState<PromoConfig>({
    is_published: false,
    badge: "",
    title: "",
    description: "",
    discount_label: "",
    promo_code: "",
    valid_until: "",
    mitra_wa_message: "",
  });
  const [savingPromo, setSavingPromo] = React.useState(false);
  const [notifyingMitra, setNotifyingMitra] = React.useState(false);
  const [mitras, setMitras] = React.useState<MitraContact[]>([]);

  // Ad Banners Management
  const [adBanners, setAdBanners] = React.useState<AdBannerItem[]>([]);
  const [bannerModalOpen, setBannerModalOpen] = React.useState(false);
  const [editingBannerId, setEditingBannerId] = React.useState<string | null>(null);
  const [bannerBadge, setBannerBadge] = React.useState("Iklan Pilihan");
  const [bannerTitle, setBannerTitle] = React.useState("");
  const [bannerSubtitle, setBannerSubtitle] = React.useState("");
  const [bannerCtaLabel, setBannerCtaLabel] = React.useState("Lihat Kos");
  const [bannerCtaHref, setBannerCtaHref] = React.useState("#daftar-kos");
  const [bannerImageUrl, setBannerImageUrl] = React.useState("");
  const [bannerUploadImages, setBannerUploadImages] = React.useState<UploadedImageItem[]>([]);
  const [savingBanners, setSavingBanners] = React.useState(false);

  React.useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/admin/promo");
      if (!res.ok) return;
      const data = await res.json();
      if (data.runningText) {
        const rt = data.runningText as RunningTextConfig;
        setRtActive(Boolean(rt.is_active));
        setRtText(rt.text ?? "");
      }
      if (data.promo) {
        setPromo(data.promo as PromoConfig);
      }
      setAdBanners(data.adBanners ?? []);
      setMitras(data.mitras ?? []);
      setLoading(false);
    };
    void load();
  }, []);

  const handleSaveRunningText = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRt(true);
    try {
      const res = await fetch("/api/admin/promo", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setting_key: "running_text_config",
          value: { is_active: rtActive, text: rtText },
        }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan running text", type: "error" });
        return;
      }
      toast({
        title: "Running text diperbarui realtime",
        description: "Perubahan langsung tampil di halaman user tanpa refresh.",
        type: "success",
      });
    } finally {
      setSavingRt(false);
    }
  };

  const savePromo = async (nextPromo: PromoConfig, msg?: string) => {
    setSavingPromo(true);
    try {
      const res = await fetch("/api/admin/promo", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setting_key: "promo_config",
          value: nextPromo,
        }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan promo", type: "error" });
        return;
      }
      setPromo(nextPromo);
      toast({
        title: msg || "Pengaturan promo diperbarui realtime",
        description: nextPromo.is_published
          ? "Promo kini tampil live di halaman publik tanpa refresh."
          : "Promo disimpan sebagai draft (belum tayang ke publik).",
        type: "success",
      });
    } finally {
      setSavingPromo(false);
    }
  };

  const handleNotifyAllMitra = async () => {
    setNotifyingMitra(true);
    try {
      const res = await fetch("/api/admin/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Info Promo Mendatang: ${promo.title}`,
          message: promo.mitra_wa_message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal mengirim notifikasi", type: "error" });
        return;
      }
      toast({
        title: `Notifikasi promo dikirim ke ${data.count} mitra`,
        description: "Sekarang kamu juga bisa klik Kirim WA ke masing-masing mitra.",
        type: "success",
      });
    } finally {
      setNotifyingMitra(false);
    }
  };

  const persistBanners = async (nextBanners: AdBannerItem[], successMsg: string) => {
    setSavingBanners(true);
    try {
      const res = await fetch("/api/admin/promo", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setting_key: "ad_banners", value: nextBanners }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan banner iklan", type: "error" });
        return;
      }
      setAdBanners(nextBanners);
      toast({ title: successMsg, description: "Tampilan di halaman user langsung terupdate realtime.", type: "success" });
    } finally {
      setSavingBanners(false);
    }
  };

  const openAddBanner = () => {
    setEditingBannerId(null);
    setBannerBadge("Iklan Pilihan");
    setBannerTitle("");
    setBannerSubtitle("");
    setBannerCtaLabel("Lihat Kos");
    setBannerCtaHref("#daftar-kos");
    setBannerImageUrl("");
    setBannerUploadImages([]);
    setBannerModalOpen(true);
  };

  const openEditBanner = (b: AdBannerItem) => {
    setEditingBannerId(b.id);
    setBannerBadge(b.badge);
    setBannerTitle(b.title);
    setBannerSubtitle(b.subtitle);
    setBannerCtaLabel(b.cta_label);
    setBannerCtaHref(b.cta_href);
    setBannerImageUrl(b.image_url);
    setBannerUploadImages(
      b.image_url
        ? [{ id: b.id, image_url: b.image_url, storage_path: "", file_size_bytes: 0, is_primary: true, sort_order: 0 }]
        : []
    );
    setBannerModalOpen(true);
  };

  const handleSaveBannerForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalImage = bannerUploadImages[0]?.image_url || bannerImageUrl.trim();
    if (editingBannerId) {
      const next = adBanners.map((b) =>
        b.id === editingBannerId
          ? {
              ...b,
              badge: bannerBadge,
              title: bannerTitle,
              subtitle: bannerSubtitle,
              cta_label: bannerCtaLabel,
              cta_href: bannerCtaHref,
              image_url: finalImage,
            }
          : b
      );
      await persistBanners(next, "Banner iklan diperbarui");
    } else {
      const newItem: AdBannerItem = {
        id: `banner-${Date.now()}`,
        is_active: true,
        badge: bannerBadge,
        title: bannerTitle,
        subtitle: bannerSubtitle,
        cta_label: bannerCtaLabel,
        cta_href: bannerCtaHref,
        image_url: finalImage,
      };
      await persistBanners([...adBanners, newItem], "Banner iklan baru dipasang");
    }
    setBannerModalOpen(false);
  };

  if (loading) {
    return <p className="text-sm text-zinc-500">Memuat pengaturan running text &amp; promo...</p>;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Running Text &amp; Promo Kost</h1>
          <p className="text-sm text-zinc-500">
            Atur running text berjalan dan promo kost. Perubahan tampil realtime di halaman user tanpa refresh.
          </p>
        </div>
        <Badge variant="success" className="gap-1.5">
          <Radio className="h-3.5 w-3.5" />
          Realtime Sync Aktif
        </Badge>
      </div>

      {/* Running Text Card */}
      <Card className="p-6">
        <h2 className="text-base font-bold text-zinc-900 mb-4 flex items-center gap-2">
          <Megaphone className="h-4 w-4 text-[#0F5BFF]" />
          Running Text (Teks Berjalan di Halaman Utama)
        </h2>
        <form onSubmit={handleSaveRunningText} className="space-y-4">
          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-zinc-800 cursor-pointer">
            <input
              type="checkbox"
              checked={rtActive}
              onChange={(e) => setRtActive(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-[#0F5BFF]"
            />
            Aktifkan Running Text di halaman user
          </label>
          <Textarea
            label="Isi Running Text"
            rows={2}
            required
            value={rtText}
            onChange={(e) => setRtText(e.target.value)}
            placeholder="Contoh: Promo Akhir Tahun! Diskon 20% sewa bulan pertama..."
          />
          <Button type="submit" isLoading={savingRt}>
            Simpan &amp; Update Running Text Realtime
          </Button>
        </form>
      </Card>

      {/* Ad Banner Management (160x60 / 8:3) */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-[#0F5BFF]" />
              Banner Iklan Bergerak (Rasio 160×60 / 8:3)
            </h2>
            <p className="text-xs text-zinc-500">
              Tambah, edit, pasang/sembunyikan, atau hapus banner iklan di halaman utama secara realtime.
            </p>
          </div>
          <Button size="sm" onClick={openAddBanner}>
            <Plus className="h-4 w-4" />
            Pasang Banner Baru
          </Button>
        </div>

        {adBanners.length === 0 ? (
          <p className="text-xs text-zinc-500">Belum ada banner iklan. Klik &ldquo;Pasang Banner Baru&rdquo; untuk menambahkan.</p>
        ) : (
          <div className="space-y-3">
            {adBanners.map((b) => (
              <div
                key={b.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-14 w-32 shrink-0 overflow-hidden rounded-xl bg-zinc-200">
                    {b.image_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={b.image_url} alt={b.title} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-zinc-900 truncate">{b.title}</p>
                      <Badge variant={b.is_active ? "success" : "outline"}>
                        {b.is_active ? "Terpasang" : "Disembunyikan"}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-500 truncate">{b.subtitle || b.cta_href}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={savingBanners}
                    onClick={() =>
                      void persistBanners(
                        adBanners.map((x) => (x.id === b.id ? { ...x, is_active: !x.is_active } : x)),
                        b.is_active ? "Banner disembunyikan" : "Banner dipasang ke halaman utama"
                      )
                    }
                  >
                    {b.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {b.is_active ? "Sembunyikan" : "Pasang"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openEditBanner(b)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600 hover:bg-red-50"
                    disabled={savingBanners}
                    onClick={() =>
                      void persistBanners(
                        adBanners.filter((x) => x.id !== b.id),
                        "Banner iklan dihapus"
                      )
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Promo Kost + Pre-Publish WA Blast */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-zinc-900">Pengaturan Promo Kost</h2>
            <p className="text-xs text-zinc-500">
              Siapkan promo, kabari mitra via WhatsApp terlebih dahulu, lalu tayangkan ke publik.
            </p>
          </div>
          <Badge variant={promo.is_published ? "success" : "outline"}>
            {promo.is_published ? "Tayang ke Publik" : "Draft (Belum Tayang)"}
          </Badge>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void savePromo(promo);
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Label Badge Promo"
              value={promo.badge}
              onChange={(e) => setPromo({ ...promo, badge: e.target.value })}
              placeholder="Promo Spesial Akhir Tahun"
            />
            <Input
              label="Highlight Diskon"
              value={promo.discount_label}
              onChange={(e) => setPromo({ ...promo, discount_label: e.target.value })}
              placeholder="HEMAT 20%"
            />
          </div>
          <Input
            label="Judul Promo"
            required
            value={promo.title}
            onChange={(e) => setPromo({ ...promo, title: e.target.value })}
          />
          <Textarea
            label="Deskripsi Promo"
            rows={2}
            value={promo.description}
            onChange={(e) => setPromo({ ...promo, description: e.target.value })}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Kode Promo"
              value={promo.promo_code}
              onChange={(e) => setPromo({ ...promo, promo_code: e.target.value })}
              placeholder="KOSTKITA20"
            />
            <Input
              label="Berlaku Hingga"
              value={promo.valid_until}
              onChange={(e) => setPromo({ ...promo, valid_until: e.target.value })}
              placeholder="31 Desember 2026"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button type="submit" variant="outline" isLoading={savingPromo}>
              Simpan Draft Promo
            </Button>
            <Button
              type="button"
              isLoading={savingPromo}
              onClick={() =>
                void savePromo(
                  { ...promo, is_published: !promo.is_published },
                  promo.is_published ? "Promo disembunyikan dari publik" : "Promo ditayangkan realtime!"
                )
              }
            >
              {promo.is_published ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  Sembunyikan dari Publik
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  Tayangkan ke Publik Realtime
                </>
              )}
            </Button>
          </div>
        </form>

        {/* Pre-publish WA Notification to Mitras */}
        <div className="border-t border-zinc-200 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">
                Kabari Mitra via WhatsApp Sebelum Tayang ke Publik
              </h3>
              <p className="text-xs text-zinc-500">
                Kirim pesan WA &amp; notifikasi ke pemilik kos yang bermitra bahwa akan ada promo.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              isLoading={notifyingMitra}
              onClick={() => void handleNotifyAllMitra()}
            >
              <Bell className="h-3.5 w-3.5" />
              Kirim Notif In-App ke Semua Mitra ({mitras.length})
            </Button>
          </div>

          <Textarea
            label="Template Pesan WhatsApp ke Mitra"
            rows={3}
            value={promo.mitra_wa_message}
            onChange={(e) => setPromo({ ...promo, mitra_wa_message: e.target.value })}
          />

          <div className="space-y-2">
            <p className="text-xs font-semibold text-zinc-600">
              Daftar Mitra Aktif ({mitras.length}) — Klik untuk langsung kirim chat WA:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {mitras.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-zinc-900 truncate">{m.business_name}</p>
                    <p className="text-xs text-zinc-500 truncate">
                      {m.whatsapp_number || "Belum ada WA"} · {m.city || "-"}
                    </p>
                  </div>
                  {m.whatsapp_number ? (
                    <a
                      href={buildWhatsAppUrl(
                        m.whatsapp_number,
                        promo.mitra_wa_message.replace("Mitra Kost Kita", m.business_name)
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shrink-0"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Chat WA
                    </a>
                  ) : (
                    <Badge variant="outline">No WA</Badge>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Add / Edit Ad Banner Modal */}
      <Modal
        open={bannerModalOpen}
        onClose={() => setBannerModalOpen(false)}
        title={editingBannerId ? "Edit Banner Iklan" : "Pasang Banner Iklan Baru"}
        description="Gunakan gambar landscape rasio 8:3 (160×60) agar tampil proporsional."
      >
        <form onSubmit={handleSaveBannerForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Badge Kecil"
              value={bannerBadge}
              onChange={(e) => setBannerBadge(e.target.value)}
              placeholder="Iklan Pilihan"
            />
            <Input
              label="Label Tombol"
              value={bannerCtaLabel}
              onChange={(e) => setBannerCtaLabel(e.target.value)}
              placeholder="Lihat Kos"
            />
          </div>
          <Input
            label="Judul Banner"
            required
            value={bannerTitle}
            onChange={(e) => setBannerTitle(e.target.value)}
            placeholder="Kos Nyaman Dekat Kampus..."
          />
          <Textarea
            label="Subjudul / Deskripsi Singkat"
            rows={2}
            value={bannerSubtitle}
            onChange={(e) => setBannerSubtitle(e.target.value)}
          />
          <Input
            label="Link Tujuan Tombol"
            value={bannerCtaHref}
            onChange={(e) => setBannerCtaHref(e.target.value)}
            placeholder="#daftar-kos atau /register"
          />
          <ImageUploader
            bucket="platform-assets"
            folderPrefix="banners"
            images={bannerUploadImages}
            onChange={setBannerUploadImages}
            multiple={false}
            label="Upload Gambar Banner"
            helperText="Atau isi URL gambar di bawah jika memakai link eksternal."
          />
          <Input
            label="Atau URL Gambar Eksternal"
            value={bannerImageUrl}
            onChange={(e) => setBannerImageUrl(e.target.value)}
            placeholder="https://..."
          />
          <Button type="submit" className="w-full" isLoading={savingBanners}>
            {editingBannerId ? "Simpan Perubahan Banner" : "Pasang Banner Sekarang"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
