"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Palette,
  Building2,
  DoorOpen,
  Images,
  Users,
  BarChart3,
  CreditCard,
  QrCode,
  Receipt,
  UserCheck,
  Wallet,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
  MessageSquareWarning,
  Star,
} from "lucide-react";
import { cn } from "@/lib/utils";

const MITRA_NAV = [
  { href: "/mitra", label: "Dashboard", icon: LayoutDashboard },
  { href: "/mitra/brand", label: "Brand Saya", icon: Palette },
  { href: "/mitra/properti", label: "Properti Saya", icon: Building2 },
  { href: "/mitra/kamar", label: "Data Kamar", icon: DoorOpen },
  { href: "/mitra/penghuni", label: "Penghuni & Booking", icon: UserCheck },
  { href: "/mitra/komplain", label: "Komplain Penghuni", icon: MessageSquareWarning },
  { href: "/mitra/ulasan", label: "Ulasan Penghuni", icon: Star },
  { href: "/mitra/tagihan", label: "Tagihan & QR Kamar", icon: Receipt },
  { href: "/mitra/keuangan", label: "Laporan Keuangan", icon: Wallet },
  { href: "/mitra/galeri", label: "Galeri Foto", icon: Images },
  { href: "/mitra/penyewa", label: "Calon Penyewa", icon: Users },
  { href: "/mitra/statistik", label: "Statistik", icon: BarChart3 },
  { href: "/mitra/langganan", label: "Langganan", icon: CreditCard },
  { href: "/mitra/pembayaran", label: "Pembayaran", icon: QrCode },
  { href: "/mitra/notifikasi", label: "Notifikasi", icon: Bell },
  { href: "/mitra/pengaturan", label: "Pengaturan Akun", icon: Settings },
];

export function MitraShell({
  businessName,
  brandSlug,
  unreadCount = 0,
  children,
}: {
  businessName: string;
  brandSlug?: string;
  unreadCount?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    const androidUi = (
      window as unknown as {
        AndroidUi?: { setSwipeRefreshEnabled?: (enabled: boolean) => void };
      }
    ).AndroidUi;
    androidUi?.setSwipeRefreshEnabled?.(!mobileOpen);

    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
      androidUi?.setSwipeRefreshEnabled?.(true);
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navContent = (
    <div className="flex min-h-full flex-col justify-between gap-4 p-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <Link href="/mitra" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/kostkita-house.png"
              alt="Kost Kita"
              className="h-9 w-auto object-contain shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-zinc-900 truncate">{businessName}</p>
              <p className="text-[11px] text-zinc-500">Panel Mitra Kos</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-lg p-1 text-zinc-500 hover:bg-zinc-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-0.5">
          {MITRA_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/mitra"
                ? pathname === "/mitra"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors touch-manipulation active:scale-[0.98]",
                  active
                    ? "bg-zinc-900 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.href === "/mitra/notifikasi" && unreadCount > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      active ? "bg-white text-zinc-900" : "bg-zinc-900 text-white"
                    )}
                  >
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-zinc-100 pt-4">
        {brandSlug && (
          <Link
            href={`/kost/${brandSlug}`}
            target="_blank"
            className="flex items-center justify-between rounded-2xl border border-zinc-200 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <span>Lihat Halaman Brand</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        )}
        <Link
          href="/"
          className="flex items-center justify-between rounded-2xl px-3.5 py-2 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
        >
          <span>Marketplace Utama</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-zinc-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64 border-r border-zinc-200 bg-white overflow-y-auto">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40 touch-none" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-[100dvh] overflow-y-auto overscroll-contain touch-pan-y shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="lg:pl-64 min-w-0 flex flex-col min-h-screen">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-xl p-2 text-zinc-700 hover:bg-zinc-100 touch-manipulation active:scale-95"
            aria-label="Buka Menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-zinc-900 truncate">{businessName}</span>
          <Link href="/mitra/notifikasi" className="relative p-2 text-zinc-700">
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-600" />
            )}
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
        <footer className="border-t border-zinc-200/70 px-4 py-3 text-center text-[11px] text-zinc-500">
          © {new Date().getFullYear()} KostKita ·{" "}
          <span className="font-semibold text-zinc-700">Di bawah naungan Arvanta Studio</span>
        </footer>
      </div>
    </div>
  );
}
