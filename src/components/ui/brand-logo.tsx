import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export function BrandLogo({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const imgClass =
    size === "sm" ? "h-8 w-8" : size === "lg" ? "h-12 w-12" : "h-10 w-10";
  const imgPx = size === "sm" ? 32 : size === "lg" ? 48 : 40;
  const titleClass =
    size === "sm" ? "text-base" : size === "lg" ? "text-xl" : "text-lg";
  const subClass =
    size === "sm" ? "text-[10px]" : size === "lg" ? "text-xs" : "text-[11px]";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <Image
        src="/images/kostkita-house.png"
        alt="Kost Kita"
        width={imgPx}
        height={imgPx}
        className={cn(imgClass, "object-contain shrink-0")}
      />
      <div className="flex flex-col leading-none">
        <span className={cn(titleClass, "font-extrabold tracking-tight")}>
          <span className="text-[#16325B]">Kost</span>{" "}
          <span className="text-[#E85D24]">Kita</span>
        </span>
        <span className={cn(subClass, "mt-0.5 font-medium text-zinc-500")}>
          Hunian Aman &amp; Nyaman
        </span>
      </div>
    </div>
  );
}
