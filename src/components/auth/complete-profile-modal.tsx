"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { LocateFixed } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

const SKIP_KEY = "kostkita_skip_profile_prompt";

export function CompleteProfileModal() {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();

  const [open, setOpen] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [city, setCity] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [locating, setLocating] = React.useState(false);

  React.useEffect(() => {
    if (
      pathname.startsWith("/login") ||
      pathname.startsWith("/register") ||
      pathname.startsWith("/forgot-password") ||
      pathname.startsWith("/admin") ||
      pathname.startsWith("/mitra")
    ) {
      return;
    }
    if (typeof window !== "undefined" && window.sessionStorage.getItem(SKIP_KEY) === "1") {
      return;
    }

    let cancelled = false;
    const checkProfile = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const user = data.user;
        if (!user || user.role !== "public") return;

        const pName = String(user.profile?.full_name ?? "").trim();
        const pPhone = String(user.profile?.phone ?? "").trim();
        const pCity = String(user.profile?.city ?? "").trim();
        if (typeof window !== "undefined" && (pName || pPhone)) {
          try {
            window.sessionStorage.setItem(
              "kostkita_profile_cache",
              JSON.stringify({ fullName: pName, phone: pPhone })
            );
            window.dispatchEvent(
              new CustomEvent("kostkita:profile-updated", {
                detail: { fullName: pName, phone: pPhone },
              })
            );
          } catch {
            // Ignore storage errors
          }
        }
        if (!pPhone || !pCity) {
          setFullName(pName);
          setPhone(pPhone);
          setCity(pCity);
          setOpen(true);
        }
      } catch {
        // Ignore transient fetch errors
      }
    };

    void checkProfile();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const handleDetectCity = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast({ title: "GPS tidak tersedia di perangkat ini", type: "error" });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&accept-language=id`;
          const res = await fetch(url);
          const data = (await res.json()) as {
            address?: {
              city?: string;
              town?: string;
              municipality?: string;
              county?: string;
              state?: string;
            };
          };
          const detected =
            data.address?.city ||
            data.address?.town ||
            data.address?.municipality ||
            data.address?.county ||
            data.address?.state ||
            "";
          if (detected) {
            setCity(detected);
            toast({ title: `Kota terdeteksi: ${detected}`, type: "success" });
          } else {
            toast({ title: "Nama kota tidak ditemukan, silakan ketik manual", type: "info" });
          }
        } catch {
          toast({ title: "Gagal mendeteksi nama kota", type: "error" });
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        toast({ title: "Izin lokasi ditolak atau GPS belum aktif", type: "info" });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
    );
  };

  const handleDismiss = () => {
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(SKIP_KEY, "1");
    }
    setOpen(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim() || "Pengguna KostKita",
          phone: phone.trim(),
          city: city.trim(),
        }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan profil", type: "error" });
        return;
      }
      const savedName = fullName.trim() || "Pengguna KostKita";
      const savedPhone = phone.trim();
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(
            "kostkita_profile_cache",
            JSON.stringify({ fullName: savedName, phone: savedPhone })
          );
          window.dispatchEvent(
            new CustomEvent("kostkita:profile-updated", {
              detail: { fullName: savedName, phone: savedPhone },
            })
          );
        } catch {
          // Ignore storage errors
        }
      }
      toast({ title: "Profil berhasil dilengkapi", type: "success" });
      setOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={handleDismiss} title="Lengkapi Profil Kamu">
      <form onSubmit={handleSave} className="space-y-4">
        <p className="text-xs text-slate-500">
          Tambahkan nomor WhatsApp dan kota agar pengajuan sewa kos lebih cepat tanpa mengetik ulang.
        </p>
        <Input
          label="Nomor WhatsApp"
          required
          placeholder="Contoh: 081234567890"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <div className="space-y-1.5">
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <Input
                label="Kota"
                required
                placeholder="Contoh: Surabaya"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDetectCity}
              isLoading={locating}
              className="h-11 shrink-0"
            >
              <LocateFixed className="h-4 w-4" />
              GPS
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={handleDismiss}
            className="flex-1"
          >
            Nanti Saja
          </Button>
          <Button type="submit" isLoading={saving} className="flex-1">
            Simpan
          </Button>
        </div>
      </form>
    </Modal>
  );
}
