"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Building2, Trash2, MapPin, Eye, EyeOff, Video, LocateFixed, BadgeCheck } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import type { Facility, Property } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import { useToast } from "@/components/ui/toast";

export default function MitraPropertiPage() {
  const { toast } = useToast();
  const [ownerId, setOwnerId] = React.useState("");
  const [properties, setProperties] = React.useState<Property[]>([]);
  const [facilities, setFacilities] = React.useState<Facility[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // Form
  const [title, setTitle] = React.useState("");
  const [kostType, setKostType] = React.useState<"putra" | "putri" | "campur" | "eksklusif">("campur");
  const [paymentScheme, setPaymentScheme] = React.useState<"bulanan" | "tahunan" | "keduanya">("bulanan");
  const [address, setAddress] = React.useState("");
  const [district, setDistrict] = React.useState("");
  const [city, setCity] = React.useState("");
  const [province, setProvince] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [rules, setRules] = React.useState("");
  const [selectedFacilities, setSelectedFacilities] = React.useState<string[]>([]);
  const [images, setImages] = React.useState<UploadedImageItem[]>([]);
  const [videoUrl, setVideoUrl] = React.useState("");
  const [latitude, setLatitude] = React.useState<string>("");
  const [longitude, setLongitude] = React.useState<string>("");
  const [uploadingVideo, setUploadingVideo] = React.useState(false);

  // Quick-edit Video & GPS modal for existing properties
  const [mediaModalProp, setMediaModalProp] = React.useState<Property | null>(null);
  const [editVideoUrl, setEditVideoUrl] = React.useState("");
  const [editLat, setEditLat] = React.useState("");
  const [editLng, setEditLng] = React.useState("");
  const [savingMedia, setSavingMedia] = React.useState(false);

  const loadData = React.useCallback(async () => {
    const res = await fetch("/api/mitra/properties");
    if (!res.ok) return;
    const data = await res.json();
    setOwnerId(data.ownerId ?? "");
    setProperties((data.properties as Property[]) ?? []);
    setFacilities((data.facilities as Facility[]) ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/mitra/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          kost_type: kostType,
          payment_scheme: paymentScheme,
          address,
          district,
          city,
          province,
          description,
          rules,
          facility_ids: selectedFacilities,
          images,
          video_url: videoUrl.trim() || null,
          latitude: latitude.trim() ? Number(latitude) : null,
          longitude: longitude.trim() ? Number(longitude) : null,
          is_published: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal menambah properti", description: data.error, type: "error" });
        return;
      }
      toast({ title: "Properti berhasil ditambahkan", type: "success" });
      setModalOpen(false);
      setTitle("");
      setAddress("");
      setDistrict("");
      setCity("");
      setDescription("");
      setRules("");
      setSelectedFacilities([]);
      setImages([]);
      setVideoUrl("");
      setLatitude("");
      setLongitude("");
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (prop: Property) => {
    const res = await fetch("/api/mitra/properties", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: prop.id, is_published: !prop.is_published }),
    });
    if (!res.ok) {
      toast({ title: "Gagal mengubah status", type: "error" });
      return;
    }
    void loadData();
  };

  const softDelete = async (id: string) => {
    if (!confirm("Hapus properti ini?")) return;
    await fetch(`/api/mitra/properties?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    toast({ title: "Properti dihapus", type: "info" });
    void loadData();
  };

  const handleUploadVideoFile = async (
    file: File | undefined,
    onDone: (url: string) => void
  ) => {
    if (!file) return;
    setUploadingVideo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("bucket", "kost-media");
      formData.append("folderPrefix", `${ownerId || "mitra"}/videos`);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal mengunggah video", description: data.error, type: "error" });
        return;
      }
      onDone(data.image_url);
      toast({ title: "Video berhasil diunggah", type: "success" });
    } finally {
      setUploadingVideo(false);
    }
  };

  const fillCurrentGps = (setLatFn: (v: string) => void, setLngFn: (v: string) => void) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast({ title: "GPS tidak tersedia di perangkat ini", type: "error" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatFn(pos.coords.latitude.toFixed(6));
        setLngFn(pos.coords.longitude.toFixed(6));
        toast({ title: "Koordinat GPS berhasil diambil", type: "success" });
      },
      () => {
        toast({ title: "Izin lokasi ditolak atau GPS tidak aktif", type: "error" });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const openMediaModal = (prop: Property) => {
    setMediaModalProp(prop);
    setEditVideoUrl(prop.video_url ?? "");
    setEditLat(prop.latitude != null ? String(prop.latitude) : "");
    setEditLng(prop.longitude != null ? String(prop.longitude) : "");
  };

  const handleSaveMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaModalProp) return;
    setSavingMedia(true);
    try {
      const res = await fetch("/api/mitra/properties", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: mediaModalProp.id,
          video_url: editVideoUrl.trim() || null,
          latitude: editLat.trim() ? Number(editLat) : null,
          longitude: editLng.trim() ? Number(editLng) : null,
        }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan Video & GPS", type: "error" });
        return;
      }
      toast({ title: "Video Tour & GPS diperbarui", type: "success" });
      setMediaModalProp(null);
      void loadData();
    } finally {
      setSavingMedia(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Properti Saya</h1>
          <p className="text-sm text-zinc-500">Kelola gedung atau lokasi kos yang kamu miliki.</p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)} className="gap-1.5">
          <Plus className="h-4 w-4" />
          Tambah Properti
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat properti...</p>
      ) : properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="Belum ada properti kos"
          description="Tambahkan properti kos pertama kamu untuk mulai mengisi data kamar."
          action={
            <Button size="sm" onClick={() => setModalOpen(true)}>
              Tambah Properti
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {properties.map((prop) => {
            const thumb =
              prop.property_images?.find((i) => i.is_primary)?.image_url ??
              prop.property_images?.[0]?.image_url;
            return (
              <Card key={prop.id} className="overflow-hidden flex flex-col">
                <div className="aspect-[16/9] bg-zinc-100 relative">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt={prop.title} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400">
                      Belum ada foto properti
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    <Badge variant={prop.is_published ? "success" : "warning"}>
                      {prop.is_published ? "Tayang" : "Disembunyikan"}
                    </Badge>
                    <Badge variant="dark" className="capitalize">
                      {prop.kost_type}
                    </Badge>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-bold text-zinc-900">{prop.title}</h3>
                      {prop.is_verified && (
                        <BadgeCheck
                          className="h-4 w-4 text-[#0F5BFF] shrink-0"
                          aria-label="Mitra Terverifikasi"
                        />
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-xs text-zinc-500">
                      <MapPin className="h-3.5 w-3.5" />
                      {prop.district}, {prop.city}
                    </p>
                    <div className="mt-3 flex items-center justify-between text-xs text-zinc-600">
                      <span>
                        {prop.available_rooms}/{prop.total_rooms} kamar tersedia
                      </span>
                      <span className="font-bold text-zinc-900">
                        {prop.min_price > 0 ? `${formatRupiah(prop.min_price)}/bln` : "Belum ada kamar"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-zinc-100 pt-3">
                    <div className="flex items-center gap-1.5">
                      <Link href={`/mitra/kamar?property=${prop.id}`}>
                        <Button size="sm" variant="outline">
                          Kelola Kamar
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openMediaModal(prop)}
                        title="Atur Video Tour & Lokasi GPS"
                      >
                        <Video className="h-3.5 w-3.5" />
                        Video & GPS
                      </Button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => togglePublish(prop)}
                        title={prop.is_published ? "Sembunyikan" : "Tayangkan"}
                      >
                        {prop.is_published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => softDelete(prop.id)}
                        className="text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Properti Kos"
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Nama Properti Kos"
            required
            placeholder="Contoh: Kost Melati Residence"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Jenis Kos"
              value={kostType}
              onChange={(e) => setKostType(e.target.value as typeof kostType)}
            >
              <option value="putra">Kos Putra</option>
              <option value="putri">Kos Putri</option>
              <option value="campur">Kos Campur</option>
              <option value="eksklusif">Kos Eksklusif</option>
            </Select>
            <Select
              label="Skema Pembayaran"
              value={paymentScheme}
              onChange={(e) => setPaymentScheme(e.target.value as typeof paymentScheme)}
            >
              <option value="bulanan">Bulanan</option>
              <option value="tahunan">Tahunan</option>
              <option value="keduanya">Bulanan & Tahunan</option>
            </Select>
          </div>
          <Input
            label="Alamat Lengkap"
            required
            placeholder="Jl. Kemang Raya No. 12"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Kecamatan"
              required
              placeholder="Mampang"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
            />
            <Input
              label="Kota"
              required
              placeholder="Jakarta Selatan"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
            <Input
              label="Provinsi"
              placeholder="DKI Jakarta"
              value={province}
              onChange={(e) => setProvince(e.target.value)}
            />
          </div>
          <Textarea
            label="Deskripsi Kos"
            required
            placeholder="Jelaskan lokasi strategis, suasana, dan keunggulan kos..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Textarea
            label="Peraturan Kos"
            placeholder="Contoh: Jam malam tamu pukul 22.00, dilarang merokok di dalam kamar."
            value={rules}
            onChange={(e) => setRules(e.target.value)}
          />

          {facilities.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-zinc-800">Fasilitas Properti</p>
              <div className="flex flex-wrap gap-2">
                {facilities.map((f) => {
                  const active = selectedFacilities.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setSelectedFacilities((prev) =>
                          active ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                        )
                      }
                      className={`rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        active
                          ? "bg-zinc-900 text-white"
                          : "border border-zinc-200 bg-white text-zinc-700"
                      }`}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {ownerId && (
            <ImageUploader
              bucket="kost-media"
              folderPrefix={`${ownerId}/properties`}
              images={images}
              onChange={setImages}
              label="Foto Properti (Tidak Mengurangi Kuota Kamar)"
            />
          )}

          <div className="space-y-2 rounded-2xl border border-zinc-200 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-zinc-800">Video Tour Singkat (15–30 dtk, Opsional)</p>
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 cursor-pointer">
                <Video className="h-3.5 w-3.5" />
                {uploadingVideo ? "Mengunggah..." : "Upload MP4/WebM"}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  disabled={uploadingVideo}
                  onChange={(e) =>
                    void handleUploadVideoFile(e.target.files?.[0], (url) => setVideoUrl(url))
                  }
                />
              </label>
            </div>
            <Input
              placeholder="Atau tempel URL video MP4 / link YouTube Shorts"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
            />
            <p className="text-[11px] text-zinc-500">
              Upload langsung maks 4MB (MP4/WebM), atau tempel link video eksternal.
            </p>
          </div>

          <div className="space-y-2 rounded-2xl border border-zinc-200 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-zinc-800">Koordinat GPS (Untuk Filter Kos Terdekat)</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => fillCurrentGps(setLatitude, setLongitude)}
              >
                <LocateFixed className="h-3.5 w-3.5" />
                Ambil Lokasi GPS
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="Latitude (cth: -7.2756)"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
              />
              <Input
                placeholder="Longitude (cth: 112.7521)"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
              />
            </div>
          </div>

          <Button type="submit" className="w-full" isLoading={saving}>
            Simpan Properti
          </Button>
        </form>
      </Modal>

      <Modal
        open={Boolean(mediaModalProp)}
        onClose={() => setMediaModalProp(null)}
        title={`Video Tour & GPS — ${mediaModalProp?.title ?? ""}`}
      >
        <form onSubmit={handleSaveMedia} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-zinc-800">Video Tour Singkat (15–30 dtk)</p>
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 cursor-pointer">
                <Video className="h-3.5 w-3.5" />
                {uploadingVideo ? "Mengunggah..." : "Upload MP4/WebM"}
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  disabled={uploadingVideo}
                  onChange={(e) =>
                    void handleUploadVideoFile(e.target.files?.[0], (url) => setEditVideoUrl(url))
                  }
                />
              </label>
            </div>
            <Input
              placeholder="URL video MP4 atau link YouTube Shorts"
              value={editVideoUrl}
              onChange={(e) => setEditVideoUrl(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-zinc-800">Koordinat GPS</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => fillCurrentGps(setEditLat, setEditLng)}
              >
                <LocateFixed className="h-3.5 w-3.5" />
                Ambil Lokasi GPS
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="Latitude"
                value={editLat}
                onChange={(e) => setEditLat(e.target.value)}
              />
              <Input
                placeholder="Longitude"
                value={editLng}
                onChange={(e) => setEditLng(e.target.value)}
              />
            </div>
          </div>

          <Button type="submit" className="w-full" isLoading={savingMedia}>
            Simpan Perubahan
          </Button>
        </form>
      </Modal>
    </div>
  );
}
