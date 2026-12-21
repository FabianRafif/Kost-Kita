"use client";

import * as React from "react";
import {
  Building2,
  Camera,
  Check,
  DoorOpen,
  MapPin,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Store,
} from "lucide-react";
import { cn, formatRupiah } from "@/lib/utils";
import type { Facility, KostType, PaymentScheme } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import { useToast } from "@/components/ui/toast";

interface MitraOwnerOption {
  id: string;
  user_id: string;
  business_name: string;
  whatsapp_number: string;
  address: string;
  city: string;
  status: string;
  full_name: string;
  email: string;
}

interface FacilitatedRoom {
  id: string;
  property_id: string;
  name: string;
  room_type: string;
  monthly_price: number;
  yearly_price: number | null;
  size_sqm: string;
  bathroom_type: "dalam" | "luar";
  is_available: boolean;
  description: string;
  room_images: UploadedImageItem[];
}

interface FacilitatedProperty {
  id: string;
  owner_id: string;
  title: string;
  slug: string;
  kost_type: KostType;
  description: string;
  rules: string;
  address: string;
  district: string;
  city: string;
  province: string;
  latitude: number | null;
  longitude: number | null;
  payment_scheme: PaymentScheme;
  min_price: number;
  total_rooms: number;
  available_rooms: number;
  is_published: boolean;
  property_images: UploadedImageItem[];
  facility_ids: string[];
  rooms: FacilitatedRoom[];
}

export default function AdminFasilitasiPage() {
  const { toast } = useToast();
  const [owners, setOwners] = React.useState<MitraOwnerOption[]>([]);
  const [selectedOwnerId, setSelectedOwnerId] = React.useState("");
  const [facilities, setFacilities] = React.useState<Facility[]>([]);
  const [properties, setProperties] = React.useState<FacilitatedProperty[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Edit Mitra Info State
  const [mitraModalOpen, setMitraModalOpen] = React.useState(false);
  const [mitraBizName, setMitraBizName] = React.useState("");
  const [mitraWa, setMitraWa] = React.useState("");
  const [mitraAddress, setMitraAddress] = React.useState("");
  const [mitraCity, setMitraCity] = React.useState("");
  const [savingMitra, setSavingMitra] = React.useState(false);

  // Property Modal State
  const [propModalOpen, setPropModalOpen] = React.useState(false);
  const [editingPropId, setEditingPropId] = React.useState<string | null>(null);
  const [propTitle, setPropTitle] = React.useState("");
  const [propType, setPropType] = React.useState<KostType>("campur");
  const [propScheme, setPropScheme] = React.useState<PaymentScheme>("bulanan");
  const [propAddress, setPropAddress] = React.useState("");
  const [propDistrict, setPropDistrict] = React.useState("");
  const [propCity, setPropCity] = React.useState("");
  const [propProvince, setPropProvince] = React.useState("");
  const [propLat, setPropLat] = React.useState("");
  const [propLng, setPropLng] = React.useState("");
  const [propDesc, setPropDesc] = React.useState("");
  const [propRules, setPropRules] = React.useState("");
  const [propPublished, setPropPublished] = React.useState(true);
  const [propFacilityIds, setPropFacilityIds] = React.useState<string[]>([]);
  const [propImages, setPropImages] = React.useState<UploadedImageItem[]>([]);
  const [savingProp, setSavingProp] = React.useState(false);
  const [geocoding, setGeocoding] = React.useState(false);

  // Room Modal State
  const [roomModalOpen, setRoomModalOpen] = React.useState(false);
  const [roomTargetPropId, setRoomTargetPropId] = React.useState<string>("");
  const [editingRoomId, setEditingRoomId] = React.useState<string | null>(null);
  const [roomName, setRoomName] = React.useState("");
  const [roomType, setRoomType] = React.useState("Standard");
  const [roomMonthly, setRoomMonthly] = React.useState("");
  const [roomYearly, setRoomYearly] = React.useState("");
  const [roomSize, setRoomSize] = React.useState("3x3");
  const [roomBath, setRoomBath] = React.useState<"dalam" | "luar">("dalam");
  const [roomAvailable, setRoomAvailable] = React.useState(true);
  const [roomDesc, setRoomDesc] = React.useState("");
  const [roomImages, setRoomImages] = React.useState<UploadedImageItem[]>([]);
  const [savingRoom, setSavingRoom] = React.useState(false);

  const loadData = React.useCallback(async (ownerId?: string) => {
    setLoading(true);
    try {
      const qs = ownerId ? `?owner_id=${encodeURIComponent(ownerId)}` : "";
      const res = await fetch(`/api/admin/facilitate${qs}`);
      if (!res.ok) return;
      const data = await res.json();
      setOwners(data.owners ?? []);
      setFacilities(data.facilities ?? []);
      setProperties(data.properties ?? []);
      if (data.selectedOwnerId) {
        setSelectedOwnerId(data.selectedOwnerId);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const currentOwner = owners.find((o) => o.id === selectedOwnerId) ?? null;

  const openMitraEdit = () => {
    if (!currentOwner) return;
    setMitraBizName(currentOwner.business_name);
    setMitraWa(currentOwner.whatsapp_number);
    setMitraAddress(currentOwner.address);
    setMitraCity(currentOwner.city);
    setMitraModalOpen(true);
  };

  const handleSaveMitra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentOwner) return;
    setSavingMitra(true);
    try {
      const res = await fetch("/api/admin/mitra", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_details",
          id: currentOwner.id,
          business_name: mitraBizName,
          whatsapp_number: mitraWa,
          address: mitraAddress,
          city: mitraCity,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        toast({ title: "Gagal menyimpan data mitra", description: d.error, type: "error" });
        return;
      }
      toast({ title: "Data & alamat mitra diperbarui", type: "success" });
      setMitraModalOpen(false);
      void loadData(currentOwner.id);
    } finally {
      setSavingMitra(false);
    }
  };

  const openCreateProperty = () => {
    setEditingPropId(null);
    setPropTitle("");
    setPropType("campur");
    setPropScheme("bulanan");
    setPropAddress(currentOwner?.address ?? "");
    setPropDistrict("");
    setPropCity(currentOwner?.city ?? "");
    setPropProvince("");
    setPropLat("");
    setPropLng("");
    setPropDesc("");
    setPropRules("");
    setPropPublished(true);
    setPropFacilityIds([]);
    setPropImages([]);
    setPropModalOpen(true);
  };

  const openEditProperty = (p: FacilitatedProperty) => {
    setEditingPropId(p.id);
    setPropTitle(p.title);
    setPropType(p.kost_type);
    setPropScheme(p.payment_scheme);
    setPropAddress(p.address);
    setPropDistrict(p.district);
    setPropCity(p.city);
    setPropProvince(p.province);
    setPropLat(p.latitude !== null && p.latitude !== undefined ? String(p.latitude) : "");
    setPropLng(p.longitude !== null && p.longitude !== undefined ? String(p.longitude) : "");
    setPropDesc(p.description);
    setPropRules(p.rules);
    setPropPublished(p.is_published);
    setPropFacilityIds(p.facility_ids ?? []);
    setPropImages(p.property_images ?? []);
    setPropModalOpen(true);
  };

  const toggleFacility = (fid: string) => {
    setPropFacilityIds((prev) =>
      prev.includes(fid) ? prev.filter((id) => id !== fid) : [...prev, fid]
    );
  };

  const handleLookupCoords = async () => {
    const q = [propAddress, propDistrict, propCity, propProvince, "Indonesia"]
      .filter(Boolean)
      .join(", ");
    if (!propAddress.trim() && !propCity.trim()) {
      toast({ title: "Isi alamat atau kota terlebih dahulu", type: "error" });
      return;
    }
    setGeocoding(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
      );
      const data = (await res.json()) as Array<{ lat: string; lon: string }>;
      if (data && data.length > 0) {
        setPropLat(Number(data[0].lat).toFixed(6));
        setPropLng(Number(data[0].lon).toFixed(6));
        toast({ title: "Koordinat lokasi ditemukan", type: "success" });
      } else {
        toast({
          title: "Koordinat tidak ditemukan otomatis",
          description: "Coba perjelas alamat/kota atau gunakan GPS / input manual.",
          type: "info",
        });
      }
    } catch {
      toast({ title: "Gagal mencari koordinat", type: "error" });
    } finally {
      setGeocoding(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      toast({ title: "Browser tidak mendukung GPS", type: "error" });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPropLat(pos.coords.latitude.toFixed(6));
        setPropLng(pos.coords.longitude.toFixed(6));
        toast({ title: "Koordinat GPS berhasil diambil", type: "success" });
      },
      () => {
        toast({ title: "Gagal mengambil lokasi GPS", type: "error" });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOwnerId) return;
    setSavingProp(true);
    try {
      const payload = {
        action: editingPropId ? "update_property" : "create_property",
        id: editingPropId,
        owner_id: selectedOwnerId,
        title: propTitle,
        kost_type: propType,
        payment_scheme: propScheme,
        address: propAddress,
        district: propDistrict,
        city: propCity,
        province: propProvince,
        latitude: propLat ? Number(propLat) : null,
        longitude: propLng ? Number(propLng) : null,
        description: propDesc,
        rules: propRules,
        is_published: propPublished,
        facility_ids: propFacilityIds,
        images: propImages,
      };
      const res = await fetch("/api/admin/facilitate", {
        method: editingPropId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal menyimpan properti", description: d.error, type: "error" });
        return;
      }
      toast({
        title: editingPropId ? "Properti, foto & fasilitas diperbarui" : "Properti baru ditambahkan",
        type: "success",
      });
      setPropModalOpen(false);
      void loadData(selectedOwnerId);
    } finally {
      setSavingProp(false);
    }
  };

  const openCreateRoom = (propertyId: string) => {
    setRoomTargetPropId(propertyId);
    setEditingRoomId(null);
    setRoomName("");
    setRoomType("Standard");
    setRoomMonthly("");
    setRoomYearly("");
    setRoomSize("3x3");
    setRoomBath("dalam");
    setRoomAvailable(true);
    setRoomDesc("");
    setRoomImages([]);
    setRoomModalOpen(true);
  };

  const openEditRoom = (r: FacilitatedRoom) => {
    setRoomTargetPropId(r.property_id);
    setEditingRoomId(r.id);
    setRoomName(r.name);
    setRoomType(r.room_type);
    setRoomMonthly(String(r.monthly_price));
    setRoomYearly(r.yearly_price ? String(r.yearly_price) : "");
    setRoomSize(r.size_sqm);
    setRoomBath(r.bathroom_type);
    setRoomAvailable(r.is_available);
    setRoomDesc(r.description);
    setRoomImages(r.room_images ?? []);
    setRoomModalOpen(true);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRoom(true);
    try {
      const payload = {
        action: editingRoomId ? "update_room" : "create_room",
        id: editingRoomId,
        property_id: roomTargetPropId,
        name: roomName,
        room_type: roomType,
        monthly_price: Number(roomMonthly),
        yearly_price: roomYearly ? Number(roomYearly) : null,
        size_sqm: roomSize,
        bathroom_type: roomBath,
        is_available: roomAvailable,
        description: roomDesc,
        images: roomImages,
      };
      const res = await fetch("/api/admin/facilitate", {
        method: editingRoomId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal menyimpan kamar", description: d.error, type: "error" });
        return;
      }
      toast({
        title: editingRoomId ? "Kamar & foto diperbarui" : "Kamar baru ditambahkan",
        type: "success",
      });
      setRoomModalOpen(false);
      void loadData(selectedOwnerId);
    } finally {
      setSavingRoom(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Fasilitasi Mitra</h1>
          <p className="text-sm text-zinc-500">
            Bantu mitra menginput foto kos, mencatat fasilitas, alamat lengkap, dan data kamar.
          </p>
        </div>
        {selectedOwnerId && (
          <Button onClick={openCreateProperty}>
            <Plus className="h-4 w-4" />
            Tambah Properti Mitra
          </Button>
        )}
      </div>

      {/* Mitra Picker */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <Select
            label="Pilih Mitra yang Dibantu"
            value={selectedOwnerId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedOwnerId(id);
              void loadData(id);
            }}
          >
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.business_name} ({o.email})
              </option>
            ))}
          </Select>
          {currentOwner && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <Store className="h-3.5 w-3.5 text-zinc-500" />
                  {currentOwner.business_name}
                </p>
                <p className="text-[11px] text-zinc-500 truncate">
                  {currentOwner.address || "Alamat belum diisi"} • {currentOwner.city || "Kota belum diisi"}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={openMitraEdit}>
                <Pencil className="h-3.5 w-3.5" />
                Edit Alamat Mitra
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Properties List */}
      {loading ? (
        <Card className="p-8 text-center text-sm text-zinc-500">Memuat data mitra...</Card>
      ) : properties.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <Building2 className="h-8 w-8 text-zinc-400 mx-auto" />
          <p className="text-sm font-medium text-zinc-700">Mitra ini belum memiliki properti kos.</p>
          <Button size="sm" onClick={openCreateProperty}>
            <Plus className="h-4 w-4" />
            Buatkan Properti Pertama
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {properties.map((p) => (
            <Card key={p.id} className="p-4 sm:p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-zinc-900">{p.title}</h2>
                    <Badge variant={p.is_published ? "success" : "default"}>
                      {p.is_published ? "Publik" : "Draft"}
                    </Badge>
                    <Badge variant="outline">{p.kost_type}</Badge>
                  </div>
                  <p className="text-xs text-zinc-500 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {[p.address, p.district, p.city].filter(Boolean).join(", ") || "Alamat belum lengkap"}
                  </p>
                  <div className="flex flex-wrap gap-3 text-xs text-zinc-600 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Camera className="h-3.5 w-3.5 text-zinc-400" />
                      {p.property_images?.length ?? 0} Foto
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5 text-zinc-400" />
                      {p.facility_ids?.length ?? 0} Fasilitas
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <DoorOpen className="h-3.5 w-3.5 text-zinc-400" />
                      {p.rooms?.length ?? 0} Kamar
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => openCreateRoom(p.id)}>
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Kamar
                  </Button>
                  <Button size="sm" onClick={() => openEditProperty(p)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Input Gambar, Fasilitas & Alamat
                  </Button>
                </div>
              </div>

              {/* Rooms under property */}
              {p.rooms && p.rooms.length > 0 && (
                <div className="border-t border-zinc-100 pt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {p.rooms.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 truncate">{r.name}</p>
                        <p className="text-[11px] text-zinc-500">
                          {formatRupiah(r.monthly_price)}/bln • {r.room_images?.length ?? 0} foto
                        </p>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => openEditRoom(r)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Modal Edit Mitra Address */}
      <Modal
        open={mitraModalOpen}
        onClose={() => setMitraModalOpen(false)}
        title="Edit Data & Alamat Mitra"
      >
        <form onSubmit={handleSaveMitra} className="space-y-3.5">
          <Input
            label="Nama Usaha / Brand Kos"
            required
            value={mitraBizName}
            onChange={(e) => setMitraBizName(e.target.value)}
          />
          <Input
            label="Nomor WhatsApp"
            value={mitraWa}
            onChange={(e) => setMitraWa(e.target.value)}
            placeholder="081234567890"
          />
          <Input
            label="Alamat Lengkap Mitra"
            value={mitraAddress}
            onChange={(e) => setMitraAddress(e.target.value)}
            placeholder="Jl. Contoh No. 10"
          />
          <Input
            label="Kota"
            value={mitraCity}
            onChange={(e) => setMitraCity(e.target.value)}
            placeholder="Yogyakarta"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setMitraModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" isLoading={savingMitra}>
              <Save className="h-4 w-4" />
              Simpan Data Mitra
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Create/Edit Property */}
      <Modal
        open={propModalOpen}
        onClose={() => setPropModalOpen(false)}
        title={editingPropId ? "Edit Properti, Foto & Fasilitas" : "Tambah Properti untuk Mitra"}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveProperty} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nama Properti Kos"
              required
              value={propTitle}
              onChange={(e) => setPropTitle(e.target.value)}
              placeholder="Contoh: Kost Melati Eksklusif"
            />
            <Select
              label="Tipe Kos"
              value={propType}
              onChange={(e) => setPropType(e.target.value as KostType)}
            >
              <option value="campur">Kos Campur</option>
              <option value="putra">Kos Putra</option>
              <option value="putri">Kos Putri</option>
              <option value="eksklusif">Eksklusif</option>
            </Select>
          </div>

          <Input
            label="Alamat Lengkap"
            required
            value={propAddress}
            onChange={(e) => setPropAddress(e.target.value)}
            placeholder="Jl. Kaliurang KM 5 No. 12"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Kecamatan / Area"
              value={propDistrict}
              onChange={(e) => setPropDistrict(e.target.value)}
              placeholder="Sleman / Pogung"
            />
            <Input
              label="Kota"
              required
              value={propCity}
              onChange={(e) => setPropCity(e.target.value)}
              placeholder="Yogyakarta"
            />
            <Input
              label="Provinsi"
              value={propProvince}
              onChange={(e) => setPropProvince(e.target.value)}
              placeholder="DI Yogyakarta"
            />
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                label="Latitude (untuk Kos Terdekat)"
                value={propLat}
                onChange={(e) => setPropLat(e.target.value)}
                placeholder="-7.7681"
              />
              <Input
                label="Longitude (untuk Kos Terdekat)"
                value={propLng}
                onChange={(e) => setPropLng(e.target.value)}
                placeholder="110.3761"
              />
              <Select
                label="Skema Pembayaran"
                value={propScheme}
                onChange={(e) => setPropScheme(e.target.value as PaymentScheme)}
              >
                <option value="bulanan">Bulanan</option>
                <option value="tahunan">Tahunan</option>
                <option value="keduanya">Bulanan &amp; Tahunan</option>
              </Select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                isLoading={geocoding}
                onClick={() => void handleLookupCoords()}
              >
                <MapPin className="h-3.5 w-3.5" />
                Cari Koordinat dari Alamat
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={handleUseGps}
              >
                Gunakan GPS Saat Ini
              </Button>
              <span className="text-[11px] text-zinc-500">
                Koordinat membuat kos muncul akurat di fitur &quot;Kos Terdekat&quot;.
              </span>
            </div>
          </div>

          <Textarea
            label="Deskripsi Kos"
            value={propDesc}
            onChange={(e) => setPropDesc(e.target.value)}
            placeholder="Ceritakan keunggulan lokasi, akses kampus/kantor, dan suasana kos..."
          />

          <Textarea
            label="Peraturan Kos"
            value={propRules}
            onChange={(e) => setPropRules(e.target.value)}
            placeholder="Contoh: Tamu menginap wajib lapor, dilarang merokok di kamar..."
          />

          {/* Facilities Picker */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-zinc-700">
              Catat Fasilitas Kos ({propFacilityIds.length} dipilih)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto rounded-2xl border border-zinc-200 p-3 bg-zinc-50">
              {facilities.map((f) => {
                const active = propFacilityIds.includes(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => toggleFacility(f.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                        active ? "border-white bg-white text-zinc-900" : "border-zinc-300"
                      )}
                    >
                      {active && <Check className="h-3 w-3" />}
                    </span>
                    <span className="truncate">{f.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Property Images */}
          <ImageUploader
            bucket="kost-media"
            folderPrefix={`properties/${selectedOwnerId}`}
            images={propImages}
            onChange={setPropImages}
            label="Foto Properti Kos"
          />

          <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={propPublished}
              onChange={(e) => setPropPublished(e.target.checked)}
              className="rounded border-zinc-300"
            />
            Publikasikan langsung ke Marketplace
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setPropModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" isLoading={savingProp}>
              <Save className="h-4 w-4" />
              Simpan Properti
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal Create/Edit Room */}
      <Modal
        open={roomModalOpen}
        onClose={() => setRoomModalOpen(false)}
        title={editingRoomId ? "Edit Kamar & Foto Kamar" : "Tambah Kamar untuk Properti"}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveRoom} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nama / Nomor Kamar"
              required
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Contoh: Kamar A1 / Deluxe"
            />
            <Input
              label="Tipe Kamar"
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              placeholder="Standard / VIP"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Harga Bulanan (Rp)"
              type="number"
              required
              value={roomMonthly}
              onChange={(e) => setRoomMonthly(e.target.value)}
              placeholder="1500000"
            />
            <Input
              label="Harga Tahunan (Opsional)"
              type="number"
              value={roomYearly}
              onChange={(e) => setRoomYearly(e.target.value)}
              placeholder="16000000"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Ukuran Kamar"
              value={roomSize}
              onChange={(e) => setRoomSize(e.target.value)}
              placeholder="3x4 m"
            />
            <Select
              label="Kamar Mandi"
              value={roomBath}
              onChange={(e) => setRoomBath(e.target.value as "dalam" | "luar")}
            >
              <option value="dalam">Kamar Mandi Dalam</option>
              <option value="luar">Kamar Mandi Luar</option>
            </Select>
          </div>

          <Textarea
            label="Deskripsi Kamar"
            value={roomDesc}
            onChange={(e) => setRoomDesc(e.target.value)}
            placeholder="AC, kasur queen, lemari, meja belajar..."
          />

          <ImageUploader
            bucket="kost-media"
            folderPrefix={`rooms/${selectedOwnerId}`}
            images={roomImages}
            onChange={setRoomImages}
            label="Foto Kamar"
          />

          <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={roomAvailable}
              onChange={(e) => setRoomAvailable(e.target.checked)}
              className="rounded border-zinc-300"
            />
            Kamar Tersedia
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setRoomModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" isLoading={savingRoom}>
              <Save className="h-4 w-4" />
              Simpan Kamar
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
