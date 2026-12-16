"use client";

import * as React from "react";
import type { QrisConfig } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/badge";
import { ImageUploader, type UploadedImageItem } from "@/components/ui/image-uploader";
import { useToast } from "@/components/ui/toast";

export default function AdminPengaturanPage() {
  const { toast } = useToast();
  const [merchantName, setMerchantName] = React.useState("KostKita Indonesia SaaS");
  const [merchantId, setMerchantId] = React.useState("");
  const [instructions, setInstructions] = React.useState("");
  const [qrisImages, setQrisImages] = React.useState<UploadedImageItem[]>([]);
  const [savingQris, setSavingQris] = React.useState(false);

  const [brandName, setBrandName] = React.useState("KostKita");
  const [tagline, setTagline] = React.useState("Temukan Kos yang Cocok untuk Kamu.");
  const [supportEmail, setSupportEmail] = React.useState("support@kostkita.id");
  const [supportWhatsapp, setSupportWhatsapp] = React.useState("6281234567890");
  const [savingInfo, setSavingInfo] = React.useState(false);

  React.useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/admin/settings");
      if (!res.ok) return;
      const data = await res.json();
      if (data.qrisConfig) {
        const cfg = data.qrisConfig as QrisConfig;
        setMerchantName(cfg.merchant_name ?? "");
        setMerchantId(cfg.merchant_id ?? "");
        setInstructions(cfg.instructions ?? "");
        if (cfg.qris_image_url) {
          setQrisImages([
            {
              id: "qris",
              image_url: cfg.qris_image_url,
              storage_path: "",
              file_size_bytes: 0,
              is_primary: true,
              sort_order: 0,
            },
          ]);
        }
      }
      if (data.platformInfo) {
        setBrandName(data.platformInfo.brand_name ?? "KostKita");
        setTagline(data.platformInfo.tagline ?? "");
        setSupportEmail(data.platformInfo.support_email ?? "");
        setSupportWhatsapp(data.platformInfo.support_whatsapp ?? "");
      }
    };
    void load();
  }, []);

  const handleSaveQris = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingQris(true);
    try {
      const payload: QrisConfig = {
        merchant_name: merchantName,
        merchant_id: merchantId,
        qris_image_url: qrisImages[0]?.image_url ?? "",
        instructions,
      };

      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setting_key: "qris_config", value: payload }),
      });

      if (!res.ok) {
        toast({ title: "Gagal menyimpan QRIS", type: "error" });
        return;
      }
      toast({
        title: "Pengaturan QRIS diperbarui",
        description: "Seluruh mitra kini melihat QRIS terbaru tanpa mengubah kode aplikasi.",
        type: "success",
      });
    } finally {
      setSavingQris(false);
    }
  };

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingInfo(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setting_key: "platform_info",
          value: {
            brand_name: brandName,
            tagline,
            support_email: supportEmail,
            support_whatsapp: supportWhatsapp,
          },
        }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan info platform", type: "error" });
        return;
      }
      toast({ title: "Informasi platform diperbarui", type: "success" });
    } finally {
      setSavingInfo(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Pengaturan Platform &amp; QRIS</h1>
        <p className="text-sm text-zinc-500">
          Kelola QRIS pembayaran langganan mitra serta informasi kontak resmi platform.
        </p>
      </div>

      <Card className="p-6">
        <h2 className="text-base font-bold text-zinc-900 mb-4">Pengaturan QRIS Resmi</h2>
        <form onSubmit={handleSaveQris} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Nama Merchant QRIS"
              required
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
            />
            <Input
              label="NMID / ID Merchant"
              value={merchantId}
              onChange={(e) => setMerchantId(e.target.value)}
            />
          </div>
          <ImageUploader
            bucket="platform-assets"
            folderPrefix="qris"
            images={qrisImages}
            onChange={setQrisImages}
            multiple={false}
            label="Gambar QRIS Resmi"
            helperText="Unggah gambar QRIS statis resmi merchant kamu."
          />
          <Textarea
            label="Instruksi Pembayaran"
            rows={4}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
          />
          <Button type="submit" isLoading={savingQris}>
            Simpan Pengaturan QRIS
          </Button>
        </form>
      </Card>

      <Card className="p-6">
        <h2 className="text-base font-bold text-zinc-900 mb-4">Informasi Platform</h2>
        <form onSubmit={handleSaveInfo} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Nama Platform"
              required
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
            />
            <Input
              label="Tagline"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Email Support"
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
            />
            <Input
              label="WhatsApp Support"
              value={supportWhatsapp}
              onChange={(e) => setSupportWhatsapp(e.target.value)}
            />
          </div>
          <Button type="submit" variant="outline" isLoading={savingInfo}>
            Simpan Informasi Platform
          </Button>
        </form>
      </Card>
    </div>
  );
}
