"use client";

import * as React from "react";
import { Upload, Star, Trash2, GripVertical, Loader2, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { KtpCropModal } from "@/components/ui/ktp-crop-modal";

export interface UploadedImageItem {
  id: string;
  image_url: string;
  storage_path: string;
  file_size_bytes: number;
  is_primary: boolean;
  sort_order: number;
}

interface ImageUploaderProps {
  bucket: "kost-media" | "brand-assets" | "payment-proofs" | "platform-assets" | "ktp-private";
  folderPrefix: string;
  images: UploadedImageItem[];
  onChange: (next: UploadedImageItem[]) => void;
  multiple?: boolean;
  maxSizeMB?: number;
  label?: string;
  helperText?: string;
}

async function compressImageToWebP(file: File, maxWidth = 1400, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") {
    return file;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
      const width = Math.round(img.width * ratio);
      const height = Math.round(img.height * ratio);

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          resolve(blob ?? file);
        },
        "image/webp",
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function ImageUploader({
  bucket,
  folderPrefix,
  images,
  onChange,
  multiple = true,
  maxSizeMB = 5,
  label = "Galeri Foto",
  helperText = "Format JPG, PNG, atau WebP (maks. 5MB/file). Foto otomatis dikompresi tanpa memotong kuota kamar.",
}: ImageUploaderProps) {
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);
  const [pendingKtpFile, setPendingKtpFile] = React.useState<File | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const uploadSingleBlob = async (blob: Blob, fileName: string) => {
    const ext = blob.type === "image/webp" ? "webp" : fileName.split(".").pop() ?? "jpg";
    const formData = new FormData();
    formData.append("file", new File([blob], `upload.${ext}`, { type: blob.type || "image/webp" }));
    formData.append("bucket", bucket);
    formData.append("folderPrefix", folderPrefix);

    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error ?? "Upload error");
    }

    return {
      id: crypto.randomUUID(),
      image_url: data.image_url as string,
      storage_path: data.storage_path as string,
      file_size_bytes: (data.file_size_bytes as number | undefined) ?? blob.size,
      is_primary: images.length === 0,
      sort_order: images.length,
    } satisfies UploadedImageItem;
  };

  const handleConfirmKtpCrop = async (croppedBlob: Blob) => {
    const sourceName = pendingKtpFile?.name ?? "ktp.webp";
    setPendingKtpFile(null);
    setUploading(true);
    setError(null);
    try {
      const item = await uploadSingleBlob(croppedBlob, sourceName);
      onChange([item]);
    } catch (err) {
      setError(`Gagal mengunggah KTP: ${err instanceof Error ? err.message : "Upload error"}`);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);

    if (bucket === "ktp-private") {
      const file = fileList[0];
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setError(`File "${file.name}" ditolak. Gunakan JPG, PNG, atau WebP.`);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
      if (file.size > maxSizeMB * 1024 * 1024) {
        setError(`File "${file.name}" melebihi batas ${maxSizeMB}MB.`);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
      setPendingKtpFile(file);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setUploading(true);

    try {
      const files = Array.from(fileList);
      const uploaded: UploadedImageItem[] = [];

      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          setError(`File "${file.name}" ditolak. Gunakan JPG, PNG, atau WebP.`);
          continue;
        }
        if (file.size > maxSizeMB * 1024 * 1024) {
          setError(`File "${file.name}" melebihi batas ${maxSizeMB}MB.`);
          continue;
        }

        const compressed = await compressImageToWebP(file);
        try {
          const item = await uploadSingleBlob(compressed, file.name);
          uploaded.push({
            ...item,
            is_primary: images.length === 0 && uploaded.length === 0,
            sort_order: images.length + uploaded.length,
          });
        } catch (err) {
          setError(`Gagal mengunggah ${file.name}: ${err instanceof Error ? err.message : "Upload error"}`);
        }
      }

      if (uploaded.length > 0) {
        const next = multiple ? [...images, ...uploaded] : [uploaded[0]];
        onChange(next.map((item, idx) => ({ ...item, sort_order: idx })));
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const setPrimary = (id: string) => {
    onChange(
      images.map((img) => ({
        ...img,
        is_primary: img.id === id,
      }))
    );
  };

  const removeImage = (id: string) => {
    const filtered = images.filter((img) => img.id !== id);
    if (filtered.length > 0 && !filtered.some((img) => img.is_primary)) {
      filtered[0].is_primary = true;
    }
    onChange(filtered.map((img, idx) => ({ ...img, sort_order: idx })));
  };

  const handleDropReorder = (targetIdx: number) => {
    if (dragIndex === null || dragIndex === targetIdx) return;
    const copy = [...images];
    const [moved] = copy.splice(dragIndex, 1);
    copy.splice(targetIdx, 0, moved);
    setDragIndex(null);
    onChange(copy.map((img, idx) => ({ ...img, sort_order: idx })));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-zinc-800">{label}</label>
        <span className="text-xs text-zinc-500">{images.length} foto</span>
      </div>

      <div
        onClick={() => inputRef.current?.click()}
        className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-6 text-center hover:border-zinc-400 hover:bg-zinc-50 transition-colors cursor-pointer"
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple={multiple}
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        {uploading ? (
          <Loader2 className="h-6 w-6 animate-spin text-zinc-700" />
        ) : (
          <Upload className="h-6 w-6 text-zinc-500" />
        )}
        <p className="mt-2 text-sm font-medium text-zinc-800">
          {uploading ? "Mengompresi & mengunggah..." : "Klik untuk pilih foto"}
        </p>
        <p className="mt-1 text-xs text-zinc-500 max-w-md">{helperText}</p>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {images.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {images.map((img, idx) => (
            <div
              key={img.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropReorder(idx)}
              className={cn(
                "group relative aspect-[4/3] overflow-hidden rounded-2xl border bg-zinc-100",
                img.is_primary ? "border-zinc-900 ring-2 ring-zinc-900/20" : "border-zinc-200"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.image_url}
                alt={`Foto ${idx + 1}`}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity" />

              <div className="absolute top-2 left-2 flex items-center gap-1">
                <span className="rounded-lg bg-black/55 p-1 text-white cursor-grab" title="Geser untuk urutkan">
                  <GripVertical className="h-3.5 w-3.5" />
                </span>
                {img.is_primary && (
                  <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                    Utama
                  </span>
                )}
              </div>

              <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                {!img.is_primary && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPrimary(img.id);
                    }}
                    className="rounded-full bg-white/95 p-1.5 text-zinc-800 hover:bg-white shadow cursor-pointer"
                    title="Jadikan Foto Utama"
                  >
                    <Star className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeImage(img.id);
                  }}
                  className="rounded-full bg-red-600/95 p-1.5 text-white hover:bg-red-700 shadow cursor-pointer"
                  title="Hapus Foto"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <ImageIcon className="h-4 w-4" />
          <span>Belum ada foto yang diunggah</span>
        </div>
      )}

      <KtpCropModal
        file={pendingKtpFile}
        onCancel={() => setPendingKtpFile(null)}
        onConfirm={(blob) => void handleConfirmKtpCrop(blob)}
      />
    </div>
  );
}
