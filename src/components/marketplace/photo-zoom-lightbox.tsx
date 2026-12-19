"use client";

import * as React from "react";
import { X, ZoomIn, ZoomOut, RotateCcw, ChevronLeft, ChevronRight } from "lucide-react";

interface PhotoZoomLightboxProps {
  photos: string[];
  initialIndex: number;
  title: string;
  onClose: () => void;
}

export function PhotoZoomLightbox({
  photos,
  initialIndex,
  title,
  onClose,
}: PhotoZoomLightboxProps) {
  const [index, setIndex] = React.useState(initialIndex);
  const [scale, setScale] = React.useState(1);
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const lastTapRef = React.useRef(0);
  const lastTouchEndRef = React.useRef(0);
  const liveRef = React.useRef({ scale: 1, x: 0, y: 0 });

  const touchRef = React.useRef<{
    mode: "none" | "pan" | "pinch" | "swipe";
    startX: number;
    startY: number;
    baseOffsetX: number;
    baseOffsetY: number;
    pinchStartDist: number;
    pinchStartScale: number;
    swipeDx: number;
  }>({
    mode: "none",
    startX: 0,
    startY: 0,
    baseOffsetX: 0,
    baseOffsetY: 0,
    pinchStartDist: 0,
    pinchStartScale: 1,
    swipeDx: 0,
  });

  const applyTransform = React.useCallback((s: number, x: number, y: number, animate: boolean) => {
    liveRef.current = { scale: s, x, y };
    const el = imgRef.current;
    if (!el) return;
    el.style.transition = animate ? "transform 140ms cubic-bezier(0.2, 0.8, 0.2, 1)" : "none";
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
  }, []);

  const setZoomImmediate = React.useCallback(
    (s: number, x = 0, y = 0, animate = true) => {
      applyTransform(s, x, y, animate);
      setScale(s);
      setOffset({ x, y });
    },
    [applyTransform]
  );

  const resetZoom = React.useCallback(() => {
    setZoomImmediate(1, 0, 0, true);
  }, [setZoomImmediate]);

  const goTo = React.useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(next, photos.length - 1));
      setIndex(clamped);
      setZoomImmediate(1, 0, 0, false);
    },
    [photos.length, setZoomImmediate]
  );

  React.useEffect(() => {
    applyTransform(1, 0, 0, false);
  }, [index, applyTransform]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") goTo(index - 1);
      else if (e.key === "ArrowRight") goTo(index + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, index, onClose]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchRef.current.mode = "pinch";
      touchRef.current.pinchStartDist = Math.hypot(dx, dy);
      touchRef.current.pinchStartScale = liveRef.current.scale;
      return;
    }

    if (e.touches.length === 1) {
      touchRef.current.mode = liveRef.current.scale > 1.05 ? "pan" : "swipe";
      touchRef.current.startX = e.touches[0].clientX;
      touchRef.current.startY = e.touches[0].clientY;
      touchRef.current.baseOffsetX = liveRef.current.x;
      touchRef.current.baseOffsetY = liveRef.current.y;
      touchRef.current.swipeDx = 0;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const t = touchRef.current;
    if (t.mode === "pinch" && e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (t.pinchStartDist > 0) {
        const nextScale = Math.max(1, Math.min(4, t.pinchStartScale * (dist / t.pinchStartDist)));
        const nextX = nextScale <= 1.02 ? 0 : liveRef.current.x;
        const nextY = nextScale <= 1.02 ? 0 : liveRef.current.y;
        applyTransform(nextScale, nextX, nextY, false);
      }
      return;
    }

    if (e.touches.length === 1) {
      const dx = e.touches[0].clientX - t.startX;
      const dy = e.touches[0].clientY - t.startY;
      if (t.mode === "pan") {
        applyTransform(liveRef.current.scale, t.baseOffsetX + dx, t.baseOffsetY + dy, false);
      } else if (t.mode === "swipe") {
        t.swipeDx = dx;
        if (Math.abs(dx) > 6) {
          applyTransform(1, dx * 0.6, 0, false);
        }
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const t = touchRef.current;
    const prevMode = t.mode;
    t.mode = "none";

    if (prevMode === "pinch") {
      const s = liveRef.current.scale;
      if (s <= 1.02) {
        resetZoom();
      } else {
        setScale(s);
        setOffset({ x: liveRef.current.x, y: liveRef.current.y });
      }
      return;
    }

    if (prevMode === "pan") {
      setOffset({ x: liveRef.current.x, y: liveRef.current.y });
    }

    const changed = e.changedTouches[0];
    const moveDist = changed
      ? Math.hypot(changed.clientX - t.startX, changed.clientY - t.startY)
      : Math.abs(t.swipeDx);

    lastTouchEndRef.current = Date.now();

    if ((prevMode === "swipe" || prevMode === "pan") && moveDist < 20) {
      const now = Date.now();
      if (now - lastTapRef.current < 350) {
        lastTapRef.current = 0;
        if (liveRef.current.scale > 1.05) {
          resetZoom();
        } else {
          setZoomImmediate(2.2, 0, 0, true);
        }
        return;
      }
      lastTapRef.current = now;
      if (prevMode === "swipe") applyTransform(1, 0, 0, true);
      return;
    }

    if (prevMode === "swipe") {
      if (Math.abs(t.swipeDx) > 55) {
        goTo(t.swipeDx < 0 ? index + 1 : index - 1);
      } else {
        applyTransform(1, 0, 0, true);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Zoom foto ${title}`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-3 z-10">
        <span className="text-xs font-semibold text-white/85">
          {index + 1} / {photos.length}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = Math.max(1, Number((liveRef.current.scale - 0.5).toFixed(2)));
              if (next <= 1.02) resetZoom();
              else setZoomImmediate(next, liveRef.current.x, liveRef.current.y, true);
            }}
            disabled={scale <= 1}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-35 cursor-pointer touch-manipulation"
            aria-label="Perkecil"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const next = Math.min(4, Number((liveRef.current.scale + 0.5).toFixed(2)));
              setZoomImmediate(next, liveRef.current.x, liveRef.current.y, true);
            }}
            disabled={scale >= 4}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-35 cursor-pointer touch-manipulation"
            aria-label="Perbesar"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          {scale > 1 && (
            <button
              type="button"
              onClick={resetZoom}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 cursor-pointer touch-manipulation"
              aria-label="Reset zoom"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 cursor-pointer touch-manipulation"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main Zoomable Image */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden touch-none"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={() => {
          if (Date.now() - lastTouchEndRef.current < 600) return;
          if (liveRef.current.scale > 1.05) resetZoom();
          else setZoomImmediate(2.2, 0, 0, true);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={photos[index]}
          alt={`${title} - Zoom ${index + 1}`}
          draggable={false}
          className="max-h-full max-w-full object-contain will-change-transform [backface-visibility:hidden]"
        />

        {photos.length > 1 && scale <= 1.05 && (
          <>
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              disabled={index === 0}
              className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30 cursor-pointer"
              aria-label="Foto sebelumnya"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              disabled={index === photos.length - 1}
              className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-30 cursor-pointer"
              aria-label="Foto berikutnya"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      <p className="py-2.5 text-center text-[11px] text-white/60">
        Cubit layar atau ketuk 2x untuk memperbesar foto
      </p>
    </div>
  );
}
