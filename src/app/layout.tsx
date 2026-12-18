import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/ui/toast";
import { PwaInstallPrompt } from "@/components/pwa/install-prompt";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://kostkitaid-nu.vercel.app"),
  title: "KostKita — Temukan Kos yang Cocok untuk Kamu",
  description:
    "Platform marketplace pencarian dan manajemen kos multi-tenant berbasis SaaS dengan update ketersediaan realtime.",
  manifest: "/manifest.json",
  openGraph: {
    title: "KostKita — Temukan Kos yang Cocok untuk Kamu",
    description:
      "Platform marketplace pencarian dan manajemen kos multi-tenant berbasis SaaS dengan update ketersediaan realtime.",
    url: "https://kostkitaid-nu.vercel.app",
    siteName: "KostKita",
    images: [{ url: "/images/hero-kost.jpg", width: 1200, height: 630, alt: "KostKita" }],
    type: "website",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "KostKita",
  },
};

export const viewport: Viewport = {
  themeColor: "#18181B",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-white text-zinc-900 font-sans">
        <ToastProvider>
          {children}
          <PwaInstallPrompt />
        </ToastProvider>
      </body>
    </html>
  );
}
