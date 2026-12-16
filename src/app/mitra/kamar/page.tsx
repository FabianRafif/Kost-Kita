"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, DoorOpen, Trash2, Lock, CheckCircle2, XCircle } from "lucide-react";
import { formatRupiah } from "@/lib/utils";
import { checkRoomQuota } from "@/lib/domain/subscription";
import type { Property, Room } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import { useToast } from "@/components/ui/toast";

export default function MitraKamarPage() {
  const { toast } = useToast();
  const [ownerId, setOwnerId] = React.useState("");
  const [properties, setProperties] = React.useState<Property[]>([]);
  const [rooms, setRooms] = React.useState<(Room & { properties?: { title: string } })[]>([]);
  const [maxRooms, setMaxRooms] = React.useState(0);
  const [loading, setLoading] = React.useState(true);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // Form
  const [propertyId, setPropertyId] = React.useState("");
  const [name, setName] = React.useState("");
  const [roomType, setRoomType] = React.useState("Deluxe AC");
  const [monthlyPrice, setMonthlyPrice] = React.useState("1500000");
  const [yearlyPrice, setYearlyPrice] = React.useState("");
  const [sizeSqm, setSizeSqm] = React.useState("3x4 m");
  const [bathroomType, setBathroomType] = React.useState<"dalam" | "luar">("dalam");
  const [description, setDescription] = React.useState("");
  const [images, setImages] = React.useState<UploadedImageItem[]>([]);

  const loadData = React.useCallback(async () => {
    const res = await fetch("/api/mitra/rooms");
    if (!res.ok) return;
    const data = await res.json();
    setOwnerId(data.ownerId ?? "");
    setMaxRooms(data.maxRooms ?? 0);
    const props = (data.properties as Property[]) ?? [];
    setProperties(props);
    setPropertyId((prev) => prev || props[0]?.id || "");
    setRooms((data.rooms as (Room & { properties?: { title: string } })[]) ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const quota = checkRoomQuota(rooms.length, maxRooms);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/mitra/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: propertyId,
          name,
          room_type: roomType,
          monthly_price: Number(monthlyPrice),
          yearly_price: yearlyPrice ? Number(yearlyPrice) : null,
          size_sqm: sizeSqm,
          bathroom_type: bathroomType,
          is_available: true,
          description,
          images,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Tidak dapat menambah kamar", description: data.error, type: "error" });
        return;
      }
      toast({
        title: "Kamar berhasil ditambahkan",
        description: `${images.length} foto tersimpan tanpa memotong kuota kamar.`,
        type: "success",
      });
      setModalOpen(false);
      setName("");
      setDescription("");
      setImages([]);
      loadData();
    } finally {
      setSaving(false);
    }
  };

  const toggleAvailability = async (room: Room) => {
    await fetch("/api/mitra/rooms", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: room.id, is_available: !room.is_available }),
    });
    toast({
      title: !room.is_available ? "Kamar ditandai Tersedia" : "Kamar ditandai Terisi",
      type: "info",
    });
    void loadData();
  };

  const softDelete = async (id: string) => {
    if (!confirm("Hapus kamar ini? Kuota kamar akan otomatis dikembalikan.")) return;
    await fetch(`/api/mitra/rooms?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    toast({ title: "Kamar dihapus", type: "info" });
    void loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Data Kamar</h1>
          <p className="text-sm text-zinc-500">
            Terpakai <strong>{rooms.length}</strong> dari <strong>{maxRooms}</strong> kuota kamar.
            Unggah banyak foto per kamar tidak memotong kuota.
          </p>
        </div>

        <Button
          size="sm"
          onClick={() => setModalOpen(true)}
          disabled={properties.length === 0 || !quota.allowed}
          className="gap-1.5"
        >
          <Plus className="h-4 w-4" />
          Tambah Kamar
        </Button>
      </div>

      {/* Quota Exceeded Banner */}
      {!loading && !quota.allowed && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-red-200 bg-red-50 p-5">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-red-900">Kuota Kamar Tercapai</p>
              <p className="text-xs text-red-800 mt-0.5">{quota.message}</p>
            </div>
          </div>
          <Link href="/mitra/langganan" className="shrink-0">
            <Button size="sm">Upgrade Paket</Button>
          </Link>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat data kamar...</p>
      ) : properties.length === 0 ? (
        <EmptyState
          icon={<DoorOpen className="h-6 w-6" />}
          title="Tambahkan properti terlebih dahulu"
          description="Kamu perlu membuat minimal 1 properti kos sebelum menambahkan kamar."
          action={
            <Link href="/mitra/properti">
              <Button size="sm">Ke Halaman Properti</Button>
            </Link>
          }
        />
      ) : rooms.length === 0 ? (
        <EmptyState
          icon={<DoorOpen className="h-6 w-6" />}
          title="Belum ada kamar"
          description="Tambahkan kamar beserta galeri foto lengkap agar pencari kos tertarik."
          action={
            quota.allowed ? (
              <Button size="sm" onClick={() => setModalOpen(true)}>
                Tambah Kamar Pertama
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map((room) => {
            const thumb =
              room.room_images?.find((i) => i.is_primary)?.image_url ??
              room.room_images?.[0]?.image_url;
            return (
              <Card key={room.id} className="overflow-hidden flex flex-col">
                <div className="aspect-[16/10] bg-zinc-100 relative">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt={room.name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400">
                      Tanpa foto
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    <Badge variant={room.is_available ? "success" : "danger"}>
                      {room.is_available ? "Tersedia" : "Terisi"}
                    </Badge>
                    <Badge variant="dark">{room.room_images?.length ?? 0} Foto</Badge>
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <p className="text-[11px] text-zinc-500">{room.properties?.title}</p>
                    <h3 className="text-base font-bold text-zinc-900">{room.name}</h3>
                    <p className="text-xs text-zinc-500">
                      {room.room_type} · {room.size_sqm} · KM{" "}
                      {room.bathroom_type === "dalam" ? "Dalam" : "Luar"}
                    </p>
                    <p className="mt-2 text-sm font-bold text-zinc-900">
                      {formatRupiah(room.monthly_price)}
                      <span className="text-xs font-normal text-zinc-500"> /bln</span>
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-zinc-100 pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleAvailability(room)}
                      className="gap-1.5"
                    >
                      {room.is_available ? (
                        <>
                          <XCircle className="h-3.5 w-3.5" /> Tandai Terisi
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Tandai Tersedia
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => softDelete(room.id)}
                      className="text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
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
        title="Tambah Kamar Baru"
        description={`Sisa kuota: ${quota.remaining} kamar`}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Select
            label="Pilih Properti"
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
          >
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Nama / Nomor Kamar"
              required
              placeholder="Kamar 01"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Tipe Kamar"
              required
              placeholder="Deluxe AC"
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Harga Bulanan (Rp)"
              type="number"
              required
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
            />
            <Input
              label="Harga Tahunan (Opsional)"
              type="number"
              placeholder="16000000"
              value={yearlyPrice}
              onChange={(e) => setYearlyPrice(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Ukuran Kamar"
              required
              placeholder="3x4 m"
              value={sizeSqm}
              onChange={(e) => setSizeSqm(e.target.value)}
            />
            <Select
              label="Kamar Mandi"
              value={bathroomType}
              onChange={(e) => setBathroomType(e.target.value as "dalam" | "luar")}
            >
              <option value="dalam">Kamar Mandi Dalam</option>
              <option value="luar">Kamar Mandi Luar</option>
            </Select>
          </div>

          <Textarea
            label="Deskripsi Kamar"
            placeholder="Fasilitas dalam kamar, jendela, pencahayaan..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          {ownerId && (
            <ImageUploader
              bucket="kost-media"
              folderPrefix={`${ownerId}/rooms`}
              images={images}
              onChange={setImages}
              label="Galeri Foto Kamar (Bebas Upload Banyak Foto)"
            />
          )}

          <Button type="submit" className="w-full" isLoading={saving}>
            Simpan Kamar
          </Button>
        </form>
      </Modal>
    </div>
  );
}
