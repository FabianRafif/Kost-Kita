"use client";

import * as React from "react";
import { CalendarCheck, CheckCircle2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface DemoConsultButtonProps {
  className?: string;
  label?: string;
}

export function DemoConsultButton({
  className = "inline-flex items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer",
  label = "Minta Demo / Konsultasi",
}: DemoConsultButtonProps) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [kostName, setKostName] = React.useState("");
  const [waNumber, setWaNumber] = React.useState("");
  const [city, setCity] = React.useState("");
  const [roomCount, setRoomCount] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/prospects/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kost_name: kostName,
          whatsapp_number: waNumber,
          city,
          room_count: roomCount,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Gagal mengirim permintaan",
          description: data.error ?? "Periksa kembali data Anda.",
          type: "error",
        });
        return;
      }
      setSubmitted(true);
      toast({
        title: "Permintaan demo terkirim",
        description: "Tim KostKita akan segera menghubungi Anda via WhatsApp.",
        type: "success",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpen = () => {
    setSubmitted(false);
    setOpen(true);
  };

  return (
    <>
      <button type="button" onClick={handleOpen} className={className}>
        <CalendarCheck className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Minta Demo & Konsultasi Mitra"
      >
        {submitted ? (
          <div className="space-y-4 py-3 text-center">
            <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900">
                Terima Kasih, Data Anda Sudah Tercatat!
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tim fasilitator KostKita akan segera menghubungi WhatsApp Anda untuk demo singkat dan bantuan aktivasi uji coba gratis 1 bulan.
              </p>
            </div>
            <Button type="button" onClick={() => setOpen(false)}>
              Tutup
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <p className="text-xs text-slate-600 leading-relaxed">
              Isi data singkat kos Anda. Tim kami akan menghubungi via WhatsApp untuk demo &amp; bantuan input data kos gratis.
            </p>
            <Input
              label="Nama Kos"
              required
              value={kostName}
              onChange={(e) => setKostName(e.target.value)}
              placeholder="Contoh: Kos Melati Indah"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Nomor WhatsApp Aktif"
                required
                value={waNumber}
                onChange={(e) => setWaNumber(e.target.value)}
                placeholder="081234567890"
              />
              <Input
                label="Kota / Area"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Medan / Jakarta / Bandung"
              />
            </div>
            <Input
              label="Perkiraan Jumlah Kamar (Opsional)"
              value={roomCount}
              onChange={(e) => setRoomCount(e.target.value)}
              placeholder="Contoh: 12 kamar"
            />
            <Textarea
              label="Pertanyaan / Catatan (Opsional)"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misal: Ingin dibantu input foto & fasilitas kos."
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button type="submit" isLoading={submitting}>
                Kirim Permintaan Demo
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
