"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  QrCode,
  Package as PackageIcon,
  Users,
  Building2,
  UserCog,
  Megaphone,
  Flag,
  History,
  Settings,
  LogOut,
  ShieldCheck,
  Menu,
  X,
  ExternalLink,
  ClipboardEdit,
  KeyRound,
  UserPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import type { AppRole } from "@/types/database";

const ADMIN_NAV = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, roles: ["super_admin", "mitra_admin"] },
  { href: "/admin/fasilitasi", label: "Fasilitasi Mitra", icon: ClipboardEdit, roles: ["super_admin", "mitra_admin"] },
  { href: "/admin/prospek", label: "Prospek Mitra (CRM)", icon: UserPlus, roles: ["super_admin", "mitra_admin"] },
  { href: "/admin/mitra", label: "Manajemen Mitra", icon: Users, roles: ["super_admin", "mitra_admin"] },
  { href: "/admin/properti", label: "Moderasi Properti", icon: Building2, roles: ["super_admin", "mitra_admin"] },
  { href: "/admin/pengguna", label: "Manajemen Pengguna", icon: UserCog, roles: ["super_admin"] },
  { href: "/admin/promo", label: "Running Text & Promo", icon: Megaphone, roles: ["super_admin"] },
  { href: "/admin/laporan", label: "Laporan Pengaduan", icon: Flag, roles: ["super_admin"] },
  { href: "/admin/audit-log", label: "Audit Trail", icon: History, roles: ["super_admin"] },
  { href: "/admin/pembayaran", label: "Verifikasi QRIS", icon: QrCode, roles: ["super_admin"] },
  { href: "/admin/paket", label: "Manajemen Paket", icon: PackageIcon, roles: ["super_admin"] },
  { href: "/admin/pengaturan", label: "Pengaturan Platform", icon: Settings, roles: ["super_admin"] },
];

export function AdminShell({
  pendingPaymentsCount = 0,
  userRole = "super_admin",
  children,
}: {
  pendingPaymentsCount?: number;
  userRole?: AppRole;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [pwModalOpen, setPwModalOpen] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [savingPw, setSavingPw] = React.useState(false);
  const visibleNav = ADMIN_NAV.filter((item) => item.roles.includes(userRole));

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

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal mengganti password", description: data.error, type: "error" });
        return;
      }
      toast({ title: "Password berhasil diperbarui", type: "success" });
      setPwModalOpen(false);
      setCurrentPassword("");
      setNewPassword("");
    } finally {
      setSavingPw(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navContent = (
    <div className="flex min-h-full flex-col justify-between gap-4 p-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-zinc-900">KostKita Admin</p>
              <p className="text-[11px] text-zinc-500">
                {userRole === "mitra_admin" ? "Admin Fasilitator Mitra" : "Super Administrator"}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-lg p-1 text-zinc-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-0.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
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
                {item.href === "/admin/pembayaran" && pendingPaymentsCount > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      active ? "bg-white text-zinc-900" : "bg-amber-500 text-white"
                    )}
                  >
                    {pendingPaymentsCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-zinc-100 pt-4">
        <Link
          href="/"
          className="flex items-center justify-between rounded-2xl px-3.5 py-2 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
        >
          <span>Lihat Marketplace</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          onClick={() => {
            setMobileOpen(false);
            setPwModalOpen(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer"
        >
          <KeyRound className="h-4 w-4" />
          Ganti Password
        </button>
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
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64 border-r border-zinc-200 bg-white overflow-y-auto">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40 touch-none" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-[100dvh] overflow-y-auto overscroll-contain touch-pan-y shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}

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
          <span className="text-sm font-bold text-zinc-900">
            {userRole === "mitra_admin" ? "Admin Mitra" : "Super Admin"}
          </span>
          <div className="w-9" />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
        <footer className="border-t border-zinc-200/70 px-4 py-3 text-center text-[11px] text-zinc-500">
          © {new Date().getFullYear()} KostKita ·{" "}
          <span className="font-semibold text-zinc-700">Di bawah naungan Arvanta Studio</span>
        </footer>
      </div>

      <Modal
        open={pwModalOpen}
        onClose={() => setPwModalOpen(false)}
        title="Ganti Password Akun"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          <Input
            label="Password Saat Ini"
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Masukkan password saat ini"
          />
          <Input
            label="Password Baru"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setPwModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" isLoading={savingPw}>
              Simpan Password
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
