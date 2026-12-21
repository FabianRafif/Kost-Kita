"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, User, Home } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { GoogleLoginButton } from "@/components/auth/google-login-button";
import { cn } from "@/lib/utils";

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [role, setRole] = React.useState<"public" | "mitra">("public");
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [businessName, setBusinessName] = React.useState("");
  const [whatsappNumber, setWhatsappNumber] = React.useState("");
  const [city, setCity] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          role,
          businessName: role === "mitra" ? businessName : undefined,
          whatsappNumber,
          city,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Pendaftaran gagal",
          description: data.error ?? "Periksa kembali data Anda.",
          type: "error",
        });
        return;
      }

      toast({
        title: "Akun berhasil dibuat",
        description:
          role === "mitra"
            ? "Silakan pilih paket langganan untuk mulai mempublikasikan kos."
            : "Selamat datang di KostKita!",
        type: "success",
      });

      router.push(role === "mitra" ? "/mitra/langganan" : "/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-zinc-50 px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-zinc-600 hover:text-zinc-900 mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Marketplace
        </Link>

        <div className="rounded-3xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="mb-5 space-y-2">
            <BrandLogo size="md" />
            <div>
              <h1 className="text-base font-bold text-zinc-900">Daftar Akun Baru</h1>
              <p className="text-xs text-zinc-500">Pilih tipe akun sesuai kebutuhan kamu</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mb-5">
            <button
              type="button"
              onClick={() => setRole("public")}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition-all cursor-pointer",
                role === "public"
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              )}
            >
              <User className="h-5 w-5" />
              <span className="text-xs font-semibold">Pencari Kos</span>
            </button>
            <button
              type="button"
              onClick={() => setRole("mitra")}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition-all cursor-pointer",
                role === "mitra"
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
              )}
            >
              <Home className="h-5 w-5" />
              <span className="text-xs font-semibold">Pemilik Kos (Mitra)</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <Input
              label="Nama Lengkap"
              required
              placeholder="Contoh: Budi Santoso"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
            {role === "mitra" && (
              <Input
                label="Nama Usaha / Brand Kos"
                required
                placeholder="Contoh: Kost Melati"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            )}
            <Input
              label="Email"
              type="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Nomor WhatsApp"
              placeholder="081234567890"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
            />
            <Input
              label="Kota"
              placeholder="Contoh: Jakarta Selatan"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
            <Input
              label="Password"
              type="password"
              required
              minLength={8}
              placeholder="Minimal 8 karakter"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <Button type="submit" className="w-full mt-2" isLoading={loading}>
              {role === "mitra" ? "Daftar sebagai Mitra" : "Buat Akun"}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-zinc-200" />
            <span className="text-[11px] font-medium text-zinc-400">atau</span>
            <div className="h-px flex-1 bg-zinc-200" />
          </div>

          <GoogleLoginButton
            role={role}
            mode="register"
            label={role === "mitra" ? "Daftar Mitra dengan Google" : "Daftar dengan Google"}
          />

          <p className="mt-6 text-center text-sm text-zinc-600">
            Sudah punya akun?{" "}
            <Link href="/login" className="font-semibold text-zinc-900 hover:underline">
              Masuk
            </Link>
          </p>
        </div>

        <p className="mt-5 text-center text-[11px] text-zinc-400">
          © {new Date().getFullYear()} KostKita · Di bawah naungan Arvanta Studio
        </p>
      </div>
    </div>
  );
}
