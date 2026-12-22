"use client";

import * as React from "react";
import { RotateCw, Maximize2, Check } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";

interface CropBox {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

type DragHandle = "move" | "nw" | "ne" | "sw" | "se" | "n" | "s" | "w" | "e";

interface KtpCropModalProps {
  file: File | null;
  onCancel: () => void;
  onConfirm: (croppedBlob: Blob) => void;
}

const MIN_SIZE = 0.12;

export function KtpCropModal({ file, onCancel, onConfirm }: KtpCropModalProps) {
  const [rotation, setRotation] = React.useState<0 | 90 | 180 | 270>(0);
  const [crop, setCrop] = React.useState<CropBox>({ x: 0, y: 0, w: 1, h: 1 });
  const [imgEl, setImgEl] = React.useState<HTMLImageElement | null>(null);
  const [previewSize, setPreviewSize] = React.useState<{ w: number; h: number }>({ w: 320, h: 200 });
  const [processing, setProcessing] = React.useState(false);

  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const dragRef = React.useRef<{
    handle: DragHandle;
    startX: number;
    startY: number;
    startCrop: CropBox;
  } | null>(null);

  React.useEffect(() => {
    if (!file) {
      setImgEl(null);
      return;
    }
    setRotation(0);
    setCrop({ x: 0, y: 0, w: 1, h: 1 });
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      setImgEl(img);
    };
    img.src = url;
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  React.useEffect(() => {
    if (!imgEl || !canvasRef.current) return;
    const rotated = rotation === 90 || rotation === 270;
    const natW = rotated ? imgEl.naturalHeight : imgEl.naturalWidth;
    const natH = rotated ? imgEl.naturalWidth : imgEl.naturalHeight;

    const maxPreviewW = Math.min(520, typeof window !== "undefined" ? window.innerWidth - 64 : 460);
    const maxPreviewH = 340;
    const scale = Math.min(maxPreviewW / natW, maxPreviewH / natH, 1);
    const dispW = Math.max(180, Math.round(natW * scale));
    const dispH = Math.max(120, Math.round(natH * scale));
    setPreviewSize({ w: dispW, h: dispH });

    const canvas = canvasRef.current;
    canvas.width = dispW;
    canvas.height = dispH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, dispW, dispH);
    ctx.save();
    ctx.translate(dispW / 2, dispH / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    const drawW = rotated ? dispH : dispW;
    const drawH = rotated ? dispW : dispH;
    ctx.drawImage(imgEl, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }, [imgEl, rotation]);

  const startDrag = (handle: DragHandle) => (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: { ...crop },
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    const stage = stageRef.current;
    if (!d || !stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - d.startX) / rect.width;
    const dy = (e.clientY - d.startY) / rect.height;
    const s = d.startCrop;
    let { x, y, w, h } = s;

    if (d.handle === "move") {
      x = Math.max(0, Math.min(1 - w, s.x + dx));
      y = Math.max(0, Math.min(1 - h, s.y + dy));
    } else {
      if (d.handle.includes("w")) {
        const nextX = Math.max(0, Math.min(s.x + s.w - MIN_SIZE, s.x + dx));
        w = s.w + (s.x - nextX);
        x = nextX;
      }
      if (d.handle.includes("e")) {
        w = Math.max(MIN_SIZE, Math.min(1 - s.x, s.w + dx));
      }
      if (d.handle.includes("n")) {
        const nextY = Math.max(0, Math.min(s.y + s.h - MIN_SIZE, s.y + dy));
        h = s.h + (s.y - nextY);
        y = nextY;
      }
      if (d.handle.includes("s")) {
        h = Math.max(MIN_SIZE, Math.min(1 - s.y, s.h + dy));
      }
    }

    setCrop({ x, y, w, h });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const handleConfirm = async () => {
    if (!imgEl || !file) return;
    setProcessing(true);
    try {
      const rotated = rotation === 90 || rotation === 270;
      const fullW = rotated ? imgEl.naturalHeight : imgEl.naturalWidth;
      const fullH = rotated ? imgEl.naturalWidth : imgEl.naturalHeight;

      const rotCanvas = document.createElement("canvas");
      rotCanvas.width = fullW;
      rotCanvas.height = fullH;
      const rotCtx = rotCanvas.getContext("2d");
      if (!rotCtx) {
        onConfirm(file);
        return;
      }

      rotCtx.translate(fullW / 2, fullH / 2);
      rotCtx.rotate((rotation * Math.PI) / 180);
      const drawW = rotated ? fullH : fullW;
      const drawH = rotated ? fullW : fullH;
      rotCtx.drawImage(imgEl, -drawW / 2, -drawH / 2, drawW, drawH);

      const sx = Math.round(crop.x * fullW);
      const sy = Math.round(crop.y * fullH);
      const sw = Math.max(1, Math.round(crop.w * fullW));
      const sh = Math.max(1, Math.round(crop.h * fullH));

      // Keep HD quality up to 2000px for crisp KTP readability
      const maxDim = 2000;
      const outScale = Math.min(1, maxDim / Math.max(sw, sh));
      const outW = Math.max(1, Math.round(sw * outScale));
      const outH = Math.max(1, Math.round(sh * outScale));

      const outCanvas = document.createElement("canvas");
      outCanvas.width = outW;
      outCanvas.height = outH;
      const outCtx = outCanvas.getContext("2d");
      if (!outCtx) {
        onConfirm(file);
        return;
      }
      outCtx.drawImage(rotCanvas, sx, sy, sw, sh, 0, 0, outW, outH);

      const blob = await new Promise<Blob>((resolve) => {
        outCanvas.toBlob((b) => resolve(b ?? file), "image/webp", 0.92);
      });
      onConfirm(blob);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal
      open={Boolean(file)}
      onClose={onCancel}
      title="Sesuaikan Foto KTP (Tanpa Background)"
      description="Geser 4 sisi kotak tepat ke pinggir kartu KTP atau putar 90° agar 1 kartu tampil penuh & tajam."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
            >
              <RotateCw className="h-3.5 w-3.5" />
              Putar 90°
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setCrop({ x: 0, y: 0, w: 1, h: 1 })}
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Foto Utuh
            </Button>
          </div>
          <span className="text-[11px] text-zinc-500">
            Resolusi HD dijaga agar tulisan KTP tetap jelas
          </span>
        </div>

        <div className="flex justify-center rounded-2xl bg-zinc-900 p-3 select-none overflow-hidden">
          <div
            ref={stageRef}
            className="relative touch-none"
            style={{ width: previewSize.w, height: previewSize.h }}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <canvas
              ref={canvasRef}
              className="block rounded-lg"
              style={{ width: previewSize.w, height: previewSize.h }}
            />

            {/* Darkened outside mask */}
            <div
              className="pointer-events-none absolute inset-0 bg-black/50"
              style={{
                clipPath: `polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% ${crop.y * 100}%, ${crop.x * 100}% ${crop.y * 100}%, ${crop.x * 100}% ${(crop.y + crop.h) * 100}%, ${(crop.x + crop.w) * 100}% ${(crop.y + crop.h) * 100}%, ${(crop.x + crop.w) * 100}% ${crop.y * 100}%, 0% ${crop.y * 100}%)`,
              }}
            />

            {/* Draggable Crop Box */}
            <div
              onPointerDown={startDrag("move")}
              className="absolute border-2 border-amber-400 cursor-move touch-none"
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
              }}
            >
              {/* Corner Handles */}
              <button
                type="button"
                aria-label="Sudut kiri atas"
                onPointerDown={startDrag("nw")}
                className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-amber-400 border-2 border-white shadow cursor-nwse-resize touch-none"
              />
              <button
                type="button"
                aria-label="Sudut kanan atas"
                onPointerDown={startDrag("ne")}
                className="absolute -top-2.5 -right-2.5 h-5 w-5 rounded-full bg-amber-400 border-2 border-white shadow cursor-nesw-resize touch-none"
              />
              <button
                type="button"
                aria-label="Sudut kiri bawah"
                onPointerDown={startDrag("sw")}
                className="absolute -bottom-2.5 -left-2.5 h-5 w-5 rounded-full bg-amber-400 border-2 border-white shadow cursor-nesw-resize touch-none"
              />
              <button
                type="button"
                aria-label="Sudut kanan bawah"
                onPointerDown={startDrag("se")}
                className="absolute -bottom-2.5 -right-2.5 h-5 w-5 rounded-full bg-amber-400 border-2 border-white shadow cursor-nwse-resize touch-none"
              />

              {/* Edge Handles */}
              <button
                type="button"
                aria-label="Sisi atas"
                onPointerDown={startDrag("n")}
                className="absolute -top-1.5 left-1/2 -translate-x-1/2 h-3 w-8 rounded-full bg-amber-400 border border-white cursor-ns-resize touch-none"
              />
              <button
                type="button"
                aria-label="Sisi bawah"
                onPointerDown={startDrag("s")}
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-3 w-8 rounded-full bg-amber-400 border border-white cursor-ns-resize touch-none"
              />
              <button
                type="button"
                aria-label="Sisi kiri"
                onPointerDown={startDrag("w")}
                className="absolute top-1/2 -left-1.5 -translate-y-1/2 h-8 w-3 rounded-full bg-amber-400 border border-white cursor-ew-resize touch-none"
              />
              <button
                type="button"
                aria-label="Sisi kanan"
                onPointerDown={startDrag("e")}
                className="absolute top-1/2 -right-1.5 -translate-y-1/2 h-8 w-3 rounded-full bg-amber-400 border border-white cursor-ew-resize touch-none"
              />
            </div>
          </div>
        </div>

        <p className="text-[11px] text-zinc-500 text-center">
          Pastikan ke-4 sudut kartu KTP berada di dalam kotak kuning agar 1 kartu utuh dan tidak terpotong.
        </p>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onCancel} disabled={processing}>
            Batal
          </Button>
          <Button type="button" isLoading={processing} onClick={() => void handleConfirm()}>
            <Check className="h-4 w-4" />
            Gunakan &amp; Unggah KTP
          </Button>
        </div>
      </div>
    </Modal>
  );
}
