"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLink, Building2, MessageCircle } from "lucide-react";
import { slugify } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

export default function MitraBrandPage() {
  const { toast } = useToast();
  const [ownerId, setOwnerId] = React.useState("");
  const [brandName, setBrandName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [primaryColor, setPrimaryColor] = React.useState("#18181B");
  const [whatsappNumber, setWhatsappNumber] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [city, setCity] = React.useState("");
  const [instagramUrl, setInstagramUrl] = React.useState("");
  const [logoUrl, setLogoUrl] = React.useState("");
  const [coverUrl, setCoverUrl] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/mitra/brand");
      if (!res.ok) return;
      const data = await res.json();
      setOwnerId(data.ownerId ?? "");
      const brand = data.brand;
      if (brand) {
        setBrandName(brand.brand_name ?? "");
        setSlug(brand.slug ?? "");
        setTagline(brand.tagline ?? "");
        setDescription(brand.description ?? "");
        setPrimaryColor(brand.primary_color ?? "#18181B");
        setWhatsappNumber(brand.whatsapp_number ?? "");
        setAddress(brand.address ?? "");
        setCity(brand.city ?? "");
        setInstagramUrl(brand.instagram_url ?? "");
        setLogoUrl(brand.logo_url ?? "");
        setCoverUrl(brand.cover_url ?? "");
      }
      setLoading(false);
    };
    void load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerId) return;
    setSaving(true);
    try {
      const cleanSlug = slugify(slug || brandName);
      const res = await fetch("/api/mitra/brand", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brand_name: brandName,
          slug: cleanSlug,
          tagline,
          description,
          primary_color: primaryColor,
          whatsapp_number: whatsappNumber,
          address,
          city,
          instagram_url: instagramUrl,
          logo_url: logoUrl,
          cover_url: coverUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal menyimpan brand", description: data.error, type: "error" });
        return;
      }
      setSlug(cleanSlug);
      toast({ title: "Identitas brand diperbarui", type: "success" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-zinc-500">Memuat pengaturan brand...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Brand Saya</h1>
          <p className="text-sm text-zinc-500">
            Atur identitas halaman publik khusus kos kamu di <code>/kost/{slug || "nama-brand"}</code>.
          </p>
        </div>
        {slug && (
          <Link href={`/kost/${slug}`} target="_blank">
            <Button size="sm" variant="outline" className="gap-1.5">
              Buka Halaman Brand
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Form */}
        <Card className="p-6 lg:col-span-3">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Nama Brand"
                required
                placeholder="Kost Melati"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
              />
              <Input
                label="URL Slug Brand"
                required
                placeholder="kost-melati"
                hint={`URL: /kost/${slugify(slug || brandName)}`}
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
              />
            </div>

            <Input
              label="Tagline Singkat"
              placeholder="Hunian nyaman & strategis dekat kampus"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />

            <Textarea
              label="Deskripsi Brand"
              placeholder="Ceritakan keunggulan jaringan kos kamu..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-zinc-800 mb-1.5">
                  Warna Utama Brand
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-11 w-14 rounded-xl border border-zinc-200 p-1 cursor-pointer"
                  />
                  <Input
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                  />
                </div>
              </div>
              <Input
                label="Nomor WhatsApp"
                required
                placeholder="081234567890"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Kota"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <Input
                label="Instagram URL"
                placeholder="https://instagram.com/kostmelati"
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
              />
            </div>

            <Input
              label="Alamat Kantor / Kos Utama"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />

            <Button type="submit" className="w-full" isLoading={saving}>
              Simpan Perubahan Brand
            </Button>
          </form>
        </Card>

        {/* Live Preview */}
        <div className="lg:col-span-2 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Live Preview Halaman Brand
          </p>
          <div className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
            <div className="h-32 w-full relative" style={{ backgroundColor: primaryColor }}>
              {coverUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={coverUrl}
                  alt="Cover Preview"
                  className="h-full w-full object-cover opacity-85"
                />
              )}
            </div>
            <div className="p-5 -mt-8 relative">
              <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border-2 border-white bg-white shadow-md">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt="Logo Preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Building2 className="h-6 w-6 text-zinc-700" />
                )}
              </div>
              <h3 className="mt-3 text-lg font-bold text-zinc-900">
                {brandName || "Nama Brand Kos"}
              </h3>
              <p className="text-xs text-zinc-500">
                {tagline || "Tagline brand kamu akan tampil di sini"}
              </p>
              <p className="mt-2 text-xs text-zinc-600 line-clamp-3">
                {description || "Deskripsi singkat tentang jaringan kos kamu."}
              </p>
              <div className="mt-4">
                <span
                  className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2 text-xs font-semibold text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Chat Pemilik
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
