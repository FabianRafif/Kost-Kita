"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

export default function MitraPengaturanPage() {
  const { toast } = useToast();
  const [businessName, setBusinessName] = React.useState("");
  const [whatsapp, setWhatsapp] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [city, setCity] = React.useState("");
  const [bankName, setBankName] = React.useState("");
  const [bankAccountNumber, setBankAccountNumber] = React.useState("");
  const [bankAccountHolder, setBankAccountHolder] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/mitra/owner");
      if (!res.ok) return;
      const data = await res.json();
      if (data.owner) {
        setBusinessName(data.owner.business_name ?? "");
        setWhatsapp(data.owner.whatsapp_number ?? "");
        setAddress(data.owner.address ?? "");
        setCity(data.owner.city ?? "");
        setBankName(data.owner.bank_name ?? "");
        setBankAccountNumber(data.owner.bank_account_number ?? "");
        setBankAccountHolder(data.owner.bank_account_holder ?? "");
      }
    };
    void load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/mitra/owner", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business_name: businessName,
          whatsapp_number: whatsapp,
          address,
          city,
          bank_name: bankName,
          bank_account_number: bankAccountNumber,
          bank_account_holder: bankAccountHolder,
        }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan", type: "error" });
        return;
      }
      toast({ title: "Pengaturan akun diperbarui", type: "success" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900">Pengaturan Akun Mitra</h1>
        <p className="text-sm text-zinc-500">Perbarui informasi usaha dan kontak utama kamu.</p>
      </div>
      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Nama Usaha Kos"
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
          />
          <Input
            label="Nomor WhatsApp"
            required
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
          />
          <Input
            label="Kota"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <Input
            label="Alamat Usaha"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />

          <div className="pt-3 border-t border-zinc-100 space-y-4">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">Rekening Bank Owner Kost</h2>
              <p className="text-xs text-zinc-500">
                Ditampilkan pada QR tagihan kamar agar penghuni bisa transfer langsung ke rekening kamu.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Nama Bank / E-Wallet"
                placeholder="BCA / BRI / Mandiri"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
              />
              <Input
                label="Nomor Rekening"
                placeholder="1234567890"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
              />
            </div>
            <Input
              label="Atas Nama Rekening"
              placeholder="Budi Santoso"
              value={bankAccountHolder}
              onChange={(e) => setBankAccountHolder(e.target.value)}
            />
          </div>

          <Button type="submit" isLoading={saving}>
            Simpan Pengaturan
          </Button>
        </form>
      </Card>
    </div>
  );
}
