"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { LogOut, User } from "lucide-react";
import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export default function ProfilPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [fullName, setFullName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [city, setCity] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<string>("public");
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/auth/me");
      if (!res.ok) {
        router.push("/login?next=/profil");
        return;
      }
      const data = await res.json();
      const user = data.user;
      setEmail(user?.email ?? "");
      setRole(user?.role ?? "public");
      if (user?.profile) {
        setFullName(user.profile.full_name ?? "");
        setPhone(user.profile.phone ?? "");
        setCity(user.profile.city ?? "");
      }
      setLoading(false);
    };
    void load();
  }, [router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, phone, city }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan", type: "error" });
        return;
      }
      toast({ title: "Profil diperbarui", type: "success" });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-zinc-50 pb-24">
      <MarketplaceNav userRole={role} isLoggedIn />
      <main className="mx-auto max-w-xl px-4 sm:px-6 py-8">
        <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-900 text-white">
                <User className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-zinc-900">Profil Akun</h1>
                <p className="text-xs text-zinc-500">{email}</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={handleLogout} className="gap-1.5">
              <LogOut className="h-4 w-4" />
              Keluar
            </Button>
          </div>

          {loading ? (
            <p className="text-sm text-zinc-500">Memuat profil...</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <Input
                label="Nama Lengkap"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                label="Nomor WhatsApp"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                label="Kota Domisili"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <Button type="submit" className="w-full" isLoading={saving}>
                Simpan Perubahan
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
