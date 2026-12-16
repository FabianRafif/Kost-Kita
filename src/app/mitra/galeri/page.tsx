"use client";

import * as React from "react";
import { Images } from "lucide-react";
import type { Room } from "@/types/database";
import { Card } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export default function MitraGaleriPage() {
  const { toast } = useToast();
  const [ownerId, setOwnerId] = React.useState("");
  const [rooms, setRooms] = React.useState<(Room & { properties?: { title: string } })[]>([]);
  const [selectedRoomId, setSelectedRoomId] = React.useState("");
  const [images, setImages] = React.useState<UploadedImageItem[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/mitra/rooms");
      if (!res.ok) return;
      const data = await res.json();
      setOwnerId(data.ownerId ?? "");
      const list = (data.rooms as (Room & { properties?: { title: string } })[]) ?? [];
      setRooms(list);
      if (list.length > 0) {
        setSelectedRoomId(list[0].id);
        setImages((list[0].room_images ?? []).sort((a, b) => a.sort_order - b.sort_order));
      }
      setLoading(false);
    };
    void load();
  }, []);

  const handleRoomChange = (roomId: string) => {
    setSelectedRoomId(roomId);
    const found = rooms.find((r) => r.id === roomId);
    setImages((found?.room_images ?? []).sort((a, b) => a.sort_order - b.sort_order));
  };

  const handleSaveGallery = async () => {
    if (!selectedRoomId || !ownerId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/mitra/gallery", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room_id: selectedRoomId, images }),
      });
      if (!res.ok) {
        const err = await res.json();
        toast({ title: "Gagal menyimpan galeri", description: err.error, type: "error" });
        return;
      }
      toast({ title: "Galeri foto kamar disimpan", type: "success" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Galeri Foto Kamar</h1>
        <p className="text-sm text-zinc-500">
          Unggah banyak foto untuk setiap kamar, atur foto utama, dan seret untuk mengubah urutan. Foto tidak memotong kuota kamar.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat galeri...</p>
      ) : rooms.length === 0 ? (
        <EmptyState
          icon={<Images className="h-6 w-6" />}
          title="Belum ada kamar"
          description="Tambahkan kamar di menu Data Kamar terlebih dahulu untuk mengelola galerinya."
        />
      ) : (
        <Card className="p-6 space-y-5">
          <div className="max-w-md">
            <Select
              label="Pilih Kamar"
              value={selectedRoomId}
              onChange={(e) => handleRoomChange(e.target.value)}
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.properties?.title} — {r.name}
                </option>
              ))}
            </Select>
          </div>

          {ownerId && (
            <ImageUploader
              bucket="kost-media"
              folderPrefix={`${ownerId}/rooms`}
              images={images}
              onChange={setImages}
              label="Foto Kamar (Drag & Drop untuk Urutan)"
            />
          )}

          <div className="flex justify-end">
            <Button onClick={handleSaveGallery} isLoading={saving}>
              Simpan Susunan Galeri
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
