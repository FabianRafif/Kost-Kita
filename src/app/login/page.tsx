"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { GoogleLoginButton } from "@/components/auth/google-login-button";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const googleError = searchParams.get("error");
  const { toast } = useToast();

  React.useEffect(() => {
    if (googleError === "account_not_registered") {
      toast({
        title: "Akun belum terdaftar",
        description: "Email ini belum terdaftar. Silakan daftar (Register) terlebih dahulu sebelum masuk.",
        type: "error",
      });
    } else if (googleError) {
      toast({
        title: "Login Google gagal",
        description: "Silakan coba lagi atau masuk dengan email.",
        type: "error",
      });
    }
  }, [googleError, toast]);

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast({
          title: "Login gagal",
          description: data.error ?? "Email atau password salah.",
          type: "error",
        });
        return;
      }

      toast({ title: "Berhasil masuk", type: "success" });

      if (nextUrl) {
        router.push(nextUrl);
      } else if (data.role === "super_admin" || data.role === "mitra_admin") {
        router.push("/admin");
      } else if (data.role === "mitra") {
        router.push("/mitra");
      } else {
        router.push("/");
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-zinc-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-zinc-600 hover:text-zinc-900 mb-6"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Marketplace
        </Link>

        <div className="rounded-3xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="mb-6 space-y-2">
            <BrandLogo size="md" />
            <div>
              <h1 className="text-base font-bold text-zinc-900">Masuk ke Akun</h1>
              <p className="text-xs text-zinc-500">Pencari Kos atau Mitra Pemilik</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email"
              type="email"
              required
              placeholder="nama@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Password"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <div className="flex justify-end">
              <Link href="/forgot-password" className="text-xs font-medium text-zinc-600 hover:text-zinc-900">
                Lupa password?
              </Link>
            </div>

            <Button type="submit" className="w-full" isLoading={loading}>
              Masuk
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3">
            <div className="h-px flex-1 bg-zinc-200" />
            <span className="text-[11px] font-medium text-zinc-400">atau</span>
            <div className="h-px flex-1 bg-zinc-200" />
          </div>

          <GoogleLoginButton nextUrl={nextUrl} mode="login" />

          <p className="mt-6 text-center text-sm text-zinc-600">
            Belum punya akun?{" "}
            <Link href="/register" className="font-semibold text-zinc-900 hover:underline">
              Daftar Sekarang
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

export default function LoginPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
      <LoginForm />
    </React.Suspense>
  );
}
