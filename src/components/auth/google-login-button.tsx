"use client";

import * as React from "react";

interface GoogleLoginButtonProps {
  nextUrl?: string | null;
  label?: string;
  role?: "public" | "mitra";
  mode?: "login" | "register";
}

export function GoogleLoginButton({
  nextUrl,
  label = "Masuk dengan Google",
  role = "public",
  mode = "login",
}: GoogleLoginButtonProps) {
  const handleGoogleLogin = () => {
    const defaultNext = role === "mitra" ? "/mitra" : "/";
    const targetNext = nextUrl && nextUrl.startsWith("/") ? nextUrl : defaultNext;
    const androidAuth = (
      window as unknown as {
        AndroidAuth?: {
          openGoogleLogin: (next: string) => void;
          openGoogleAuth?: (next: string, mode: string, role: string) => void;
        };
      }
    ).AndroidAuth;

    if (androidAuth?.openGoogleAuth) {
      androidAuth.openGoogleAuth(targetNext, mode, role);
      return;
    }

    if (androidAuth?.openGoogleLogin) {
      androidAuth.openGoogleLogin(targetNext);
      return;
    }

    const roleQuery = role === "mitra" ? "&role=mitra" : "";
    const modeQuery = mode === "register" ? "&mode=register" : "&mode=login";
    window.location.href = `/api/auth/google?next=${encodeURIComponent(targetNext)}${roleQuery}${modeQuery}`;
  };

  return (
    <button
      type="button"
      onClick={handleGoogleLogin}
      className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-800 shadow-xs hover:bg-zinc-50 active:scale-[0.99] transition-all cursor-pointer"
    >
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.56-5.15 3.56-8.66Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.1A12 12 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.25 2.69 1.28 6.62l4 3.1c.95-2.85 3.6-4.96 6.72-4.96Z"
        />
      </svg>
      <span>{label}</span>
    </button>
  );
}
