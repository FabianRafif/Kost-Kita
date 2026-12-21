"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Heart, ArrowLeftRight, User } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { NotificationBell } from "@/components/marketplace/notification-bell";
import { cn } from "@/lib/utils";

export function MarketplaceNav({
  userRole: propUserRole,
  isLoggedIn: propIsLoggedIn,
  hideDesktopHeader = false,
}: {
  userRole?: string | null;
  isLoggedIn?: boolean;
  hideDesktopHeader?: boolean;
}) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = React.useState<string | null>(null);
  const [clientAuth, setClientAuth] = React.useState<{
    isLoggedIn: boolean;
    userRole: string | null;
  }>({
    isLoggedIn: Boolean(propIsLoggedIn),
    userRole: propUserRole ?? null,
  });

  React.useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  React.useEffect(() => {
    if (propIsLoggedIn !== undefined) {
      const next = { isLoggedIn: propIsLoggedIn, userRole: propUserRole ?? null };
      setClientAuth(next);
      try {
        sessionStorage.setItem("kostkita_nav_auth", JSON.stringify(next));
      } catch {
        // ignore
      }
      return;
    }

    // Untuk halaman client-only seperti /bandingkan atau loading.tsx, baca cache dulu lalu verifikasi /api/auth/me
    try {
      const cached = sessionStorage.getItem("kostkita_nav_auth");
      if (cached) {
        const parsed = JSON.parse(cached);
        setClientAuth({
          isLoggedIn: Boolean(parsed.isLoggedIn),
          userRole: parsed.userRole ?? null,
        });
      }
    } catch {
      // ignore
    }

    fetch("/api/auth/me")
      .then(async (res) => {
        if (res.status === 401) {
          const next = { isLoggedIn: false, userRole: null };
          setClientAuth(next);
          try {
            sessionStorage.setItem("kostkita_nav_auth", JSON.stringify(next));
          } catch {
            // ignore
          }
          return;
        }
        if (res.ok) {
          const data = await res.json();
          const next = {
            isLoggedIn: Boolean(data.user),
            userRole: data.user?.role ?? null,
          };
          setClientAuth(next);
          try {
            sessionStorage.setItem("kostkita_nav_auth", JSON.stringify(next));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // Pertahankan status auth terakhir jika jaringan sedang lambat
      });
  }, [propIsLoggedIn, propUserRole]);

  const isLoggedIn = propIsLoggedIn !== undefined ? propIsLoggedIn : clientAuth.isLoggedIn;
  const userRole = propIsLoggedIn !== undefined ? propUserRole : clientAuth.userRole;

  const dashboardHref =
    userRole === "super_admin" || userRole === "mitra_admin"
      ? "/admin"
      : userRole === "mitra"
      ? "/mitra"
      : "/register";

  const mobileNavItems = [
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
  ];

  const currentTarget = pendingHref ?? pathname;
  const activeIndex = mobileNavItems.findIndex((item) => item.href === currentTarget);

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
              prefetch={false}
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
              href={isLoggedIn ? dashboardHref : "/gabung-mitra"}
              className={cn(
                "hover:text-[#0F5BFF] transition-colors",
                pathname === "/gabung-mitra" && "text-[#0F5BFF] font-semibold"
              )}
            >
              {userRole === "super_admin"
                ? "Dashboard Admin"
                : userRole === "mitra_admin"
                ? "Panel Fasilitator"
                : userRole === "mitra"
                ? "Dashboard Mitra"
                : "Daftarkan Kos"}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {isLoggedIn ? (
              <>
                <NotificationBell />
                <Link
                  href={userRole === "public" ? "/profil" : dashboardHref}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0F5BFF] px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-500/25 hover:bg-[#0B49D1] transition-colors"
                >
                  <User className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Akun Saya</span>
                </Link>
              </>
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

      {/* Mobile Floating Bottom Pill Bar (iOS-style smooth sliding indicator) */}
      <nav
        aria-label="Navigasi Bawah"
        className="pointer-events-none fixed left-4 right-4 z-50 md:hidden bottom-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))]"
      >
        <div className="pointer-events-auto relative mx-auto flex max-w-sm items-center rounded-full border border-slate-200/90 bg-white/95 p-1.5 shadow-[0_12px_36px_rgba(15,23,42,0.14)] backdrop-blur-md">
          {activeIndex >= 0 && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 rounded-full bg-[#0F5BFF] shadow-md shadow-blue-500/30 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform"
              style={{
                width: `calc((100% - 0.75rem) / ${mobileNavItems.length})`,
                transform: `translateX(${activeIndex * 100}%)`,
              }}
            />
          )}
          {mobileNavItems.map((item, idx) => {
            const active = idx === activeIndex;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => setPendingHref(item.href)}
                aria-label={item.label}
                className={cn(
                  "relative z-10 flex flex-1 h-12 items-center justify-center rounded-full transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] touch-manipulation active:scale-90",
                  active
                    ? "text-white scale-105"
                    : "text-slate-500 hover:text-slate-900"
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
