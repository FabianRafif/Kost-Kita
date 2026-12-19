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
    if (googleError) {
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
      } else if (data.role === "super_admin") {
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
              <p className="text-xs text-zinc-500">Pencari Kos, Mitra Pemilik, atau Super Admin</p>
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

          <GoogleLoginButton nextUrl={nextUrl} />

          <p className="mt-6 text-center text-sm text-zinc-600">
            Belum punya akun?{" "}
            <Link href="/register" className="font-semibold text-zinc-900 hover:underline">
              Daftar Sekarang
            </Link>
          </p>

          <div className="mt-6 border-t border-zinc-100 pt-5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Akun Demo Cepat (Password: demo12345)
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  setEmail("admin@kostkita.demo");
                  setPassword("demo12345");
                }}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-left text-xs hover:border-[#0F5BFF] hover:bg-blue-50/40 cursor-pointer"
              >
                <span className="font-bold text-zinc-900">Super Admin</span>{" "}
                <span className="text-zinc-500">· admin@kostkita.demo</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {[
                  { label: "Pengusaha 1 (Mawar)", email: "mitra1@kostkita.demo" },
                  { label: "Pengusaha 2 (Melati)", email: "mitra2@kostkita.demo" },
                  { label: "Pengusaha 3 (Anggrek)", email: "mitra3@kostkita.demo" },
                  { label: "Pengusaha 4 (Cempaka)", email: "mitra4@kostkita.demo" },
                  { label: "Pengusaha 5 (Kenanga)", email: "mitra5@kostkita.demo" },
                ].map((m) => (
                  <button
                    key={m.email}
                    type="button"
                    onClick={() => {
                      setEmail(m.email);
                      setPassword("demo12345");
                    }}
                    className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-left text-[11px] hover:border-[#0F5BFF] hover:bg-blue-50/40 cursor-pointer truncate"
                  >
                    <span className="font-semibold text-zinc-800">{m.label}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: "User 1", email: "user1@kostkita.demo" },
                  { label: "User 2", email: "user2@kostkita.demo" },
                  { label: "User 3", email: "user3@kostkita.demo" },
                ].map((u) => (
                  <button
                    key={u.email}
                    type="button"
                    onClick={() => {
                      setEmail(u.email);
                      setPassword("demo12345");
                    }}
                    className="rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-center text-[11px] font-semibold text-zinc-700 hover:border-[#0F5BFF] hover:bg-blue-50/40 cursor-pointer"
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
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
