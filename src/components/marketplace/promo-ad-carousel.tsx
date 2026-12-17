"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Tag } from "lucide-react";
import type { AdBannerItem } from "@/app/api/marketplace/promo/route";

export function PromoAdCarousel({ banners }: { banners: AdBannerItem[] }) {
  const [activeIndex, setActiveIndex] = React.useState(0);

  React.useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [banners.length]);

  const safeIndex = banners.length > 0 ? activeIndex % banners.length : 0;

  if (banners.length === 0) return null;

  return (
    <section aria-label="Banner Iklan" className="w-full">
      {/* 160 x 60 cm landscape proportion = 8:3 aspect ratio */}
      <div className="relative w-full aspect-[8/3] max-h-[340px] overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-200/70 bg-slate-900 shadow-[0_12px_36px_rgba(15,23,42,0.08)]">
        <div
          className="flex h-full w-full transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {banners.map((slide, idx) => (
            <div key={slide.id} className="relative h-full w-full shrink-0">
              {slide.image_url && (
                <Image
                  src={slide.image_url}
                  alt={slide.title}
                  fill
                  sizes="(min-width: 1280px) 1320px, 100vw"
                  loading={idx === 0 ? "eager" : "lazy"}
                  className="object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-[#0F172A]/85 via-[#0F172A]/60 to-transparent" />

              <div className="relative z-10 flex h-full flex-col justify-center px-4 sm:px-8 lg:px-12 max-w-2xl text-white">
                {slide.badge && (
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-sm px-2.5 py-0.5 text-[10px] sm:text-xs font-semibold text-sky-200">
                    <Tag className="h-3 w-3" />
                    {slide.badge}
                  </span>
                )}
                <h3 className="mt-1.5 sm:mt-2.5 text-sm sm:text-xl lg:text-2xl font-extrabold leading-tight line-clamp-2">
                  {slide.title}
                </h3>
                {slide.subtitle && (
                  <p className="hidden sm:block mt-1.5 text-xs lg:text-sm text-slate-200 line-clamp-2">
                    {slide.subtitle}
                  </p>
                )}
                {slide.cta_label && (
                  <div className="mt-2 sm:mt-4">
                    <Link
                      href={slide.cta_href || "#daftar-kos"}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0F5BFF] px-3.5 py-1.5 sm:px-5 sm:py-2 text-[11px] sm:text-xs font-semibold text-white shadow-md hover:bg-[#0B49D1] transition-colors"
                    >
                      {slide.cta_label}
                      <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
