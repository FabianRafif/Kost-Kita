"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Building2, Trash2, MapPin, Eye, EyeOff } from "lucide-react";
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
                    <h3 className="text-base font-bold text-zinc-900">{prop.title}</h3>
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
                    <Link href={`/mitra/kamar?property=${prop.id}`}>
                      <Button size="sm" variant="outline">
                        Kelola Kamar
                      </Button>
                    </Link>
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

          <Button type="submit" className="w-full" isLoading={saving}>
            Simpan Properti
          </Button>
        </form>
      </Modal>
    </div>
  );
}
