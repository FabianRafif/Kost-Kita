"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Heart, ArrowLeftRight, User } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { cn } from "@/lib/utils";

export function MarketplaceNav({
  userRole,
  isLoggedIn,
  hideDesktopHeader = false,
}: {
  userRole?: string | null;
  isLoggedIn?: boolean;
  hideDesktopHeader?: boolean;
}) {
  const pathname = usePathname();
  const dashboardHref =
    userRole === "super_admin" ? "/admin" : userRole === "mitra" ? "/mitra" : "/mitra/daftar";

  return (
    <>
      {/* Top Header */}
      <header
        className={cn(
          "sticky top-0 z-30 border-b border-slate-100 bg-white/95 backdrop-blur-md",
          hideDesktopHeader && "lg:hidden"
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <Link href="/" className="flex items-center">
            <BrandLogo size="sm" />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <Link
              href="/"
              className={cn(
                "hover:text-[#0F5BFF] transition-colors",
                pathname === "/" && "text-[#0F5BFF] font-semibold"
              )}
            >
              Cari Kos
            </Link>
            <Link
              href="/favorit"
              className={cn(
                "hover:text-[#0F5BFF] transition-colors",
                pathname === "/favorit" && "text-[#0F5BFF] font-semibold"
              )}
            >
              Favorit
            </Link>
            <Link
              href="/bandingkan"
              className={cn(
                "hover:text-[#0F5BFF] transition-colors",
                pathname === "/bandingkan" && "text-[#0F5BFF] font-semibold"
              )}
            >
              Bandingkan
            </Link>
            <Link
              href={isLoggedIn ? dashboardHref : "/mitra/daftar"}
              className="hover:text-[#0F5BFF] transition-colors"
            >
              {userRole === "super_admin"
                ? "Dashboard Admin"
                : userRole === "mitra"
                ? "Dashboard Mitra"
                : "Daftarkan Kos"}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {isLoggedIn ? (
              <Link
                href={userRole === "public" ? "/profil" : dashboardHref}
                className="inline-flex items-center gap-2 rounded-full bg-[#0F5BFF] px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-500/25 hover:bg-[#0B49D1] transition-colors"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Akun Saya</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-full bg-[#0F5BFF] px-5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-500/25 hover:bg-[#0B49D1] transition-colors"
              >
                Masuk
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Floating Bottom Pill Bar (Matches Reference UI) */}
      <nav className="fixed bottom-4 left-4 right-4 z-40 md:hidden">
        <div className="mx-auto flex max-w-sm items-center justify-around rounded-full border border-slate-200/80 bg-white/95 px-3 py-2 shadow-[0_12px_36px_rgba(15,23,42,0.14)] backdrop-blur-md">
          {[
            { href: "/", label: "Beranda", icon: Home },
            { href: "/favorit", label: "Favorit", icon: Heart },
            { href: "/bandingkan", label: "Banding", icon: ArrowLeftRight },
            {
              href: isLoggedIn
                ? userRole === "public"
                  ? "/profil"
                  : dashboardHref
                : "/login",
              label: isLoggedIn ? "Akun" : "Masuk",
              icon: User,
            },
          ].map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                className={cn(
                  "flex h-11 w-11 items-center justify-center rounded-full transition-all",
                  active
                    ? "bg-[#0F5BFF] text-white shadow-md shadow-blue-500/30"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-5 w-5" />
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
