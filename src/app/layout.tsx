import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/ui/toast";
import { PwaInstallPrompt } from "@/components/pwa/install-prompt";
import { OfflineBanner } from "@/components/ui/offline-banner";
import { CompleteProfileModal } from "@/components/auth/complete-profile-modal";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://kostkita.biz.id"),
  applicationName: "KostKita",
  title: "KostKita — Cari Kos Terdekat & Kelola Kos Online",
  description:
    "Cari kos murah, nyaman, dan terdekat dengan cek kamar kosong realtime serta ajukan sewa online. Pemilik kos bisa kelola kamar & tagihan QR gratis 1 bulan.",
  keywords: [
    "cari kos",
    "sewa kos",
    "info kos murah",
    "kos terdekat",
    "kos bulanan",
    "aplikasi manajemen kos",
    "kelola kos online",
    "KostKita",
    "kostkita.biz.id",
  ],
  icons: {
    icon: [
      { url: "/icons/kostkita-logo.png", type: "image/png" },
    ],
    shortcut: "/icons/kostkita-logo.png",
    apple: "/icons/kostkita-logo.png",
  },
  manifest: "/manifest.json",
  verification: {
    google: "GCUm8Z3XHlfV3AFRHmXPHRHvZOyu8byQCwBG06Pblxs",
  },
  openGraph: {
    title: "KostKita — Cari Kos Terdekat & Kelola Kos Online",
    description:
      "Cari kos murah, nyaman, dan terdekat dengan cek kamar kosong realtime serta ajukan sewa online. Pemilik kos bisa kelola kamar & tagihan QR gratis 1 bulan.",
    url: "https://kostkita.biz.id",
    siteName: "KostKita",
    images: [{ url: "/images/hero-kost.jpg", width: 1200, height: 630, alt: "KostKita" }],
    type: "website",
    locale: "id_ID",
  },
  twitter: {
    card: "summary_large_image",
    title: "KostKita — Cari Kos Terdekat & Kelola Kos Online",
    description:
      "Cari kos nyaman terdekat dengan cek kamar kosong realtime & kelola kos modern dengan tagihan QR.",
    images: ["/images/hero-kost.jpg"],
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: "KostKita",
                alternateName: ["KostKita.id", "kostkita.biz.id"],
                url: "https://kostkita.biz.id",
              },
              {
                "@context": "https://schema.org",
                "@type": "Organization",
                name: "KostKita",
                url: "https://kostkita.biz.id",
                logo: "https://kostkita.biz.id/icons/kostkita-logo.png",
              },
            ]),
          }}
        />
        <ToastProvider>
          <OfflineBanner />
          {children}
          <CompleteProfileModal />
          <PwaInstallPrompt />
        </ToastProvider>
      </body>
    </html>
  );
}
