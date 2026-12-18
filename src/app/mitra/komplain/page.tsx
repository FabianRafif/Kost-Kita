"use client";

import * as React from "react";
import {
  MessageSquareWarning,
  Phone,
  CheckCircle2,
  Clock,
  Wrench,
} from "lucide-react";
import { buildWhatsAppUrl, cn, formatDateID } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";

interface MitraComplaintRow {
  id: string;
  property_title: string;
  room_name: string | null;
  room_label: string;
  sender_name: string;
  sender_whatsapp: string;
  category: string;
  title: string;
  description: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  mitra_reply: string | null;
  created_at: string;
}

export default function MitraKomplainPage() {
  const { toast } = useToast();
  const [complaints, setComplaints] = React.useState<MitraComplaintRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "open" | "in_progress" | "resolved">("all");
  const [replyTarget, setReplyTarget] = React.useState<MitraComplaintRow | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [replyStatus, setReplyStatus] = React.useState<"in_progress" | "resolved">("in_progress");
  const [saving, setSaving] = React.useState(false);

  const loadComplaints = React.useCallback(async () => {
    try {
      const res = await fetch("/api/mitra/complaints");
      if (!res.ok) return;
      const data = await res.json();
      setComplaints(data.complaints ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadComplaints();
    const es = new EventSource("/api/realtime/stream");
    es.onmessage = (e) => {
      try {
        const evt = JSON.parse(e.data);
        if (evt.topic === "complaints") {
          void loadComplaints();
        }
      } catch {
        // ignore
      }
    };
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadComplaints();
      }
    }, 15000);
    const onFocus = () => void loadComplaints();
    window.addEventListener("focus", onFocus);
    return () => {
      es.close();
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadComplaints]);

  const handleQuickStatus = async (id: string, status: "open" | "in_progress" | "resolved") => {
    const res = await fetch("/api/mitra/complaints", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      toast({ title: "Gagal memperbarui status", type: "error" });
      return;
    }
    toast({
      title: status === "resolved" ? "Komplain ditandai selesai" : "Status komplain diperbarui",
      type: "success",
    });
    void loadComplaints();
  };

  const openReplyModal = (row: MitraComplaintRow, nextStatus: "in_progress" | "resolved") => {
    setReplyTarget(row);
    setReplyText(row.mitra_reply ?? "");
    setReplyStatus(nextStatus);
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    setSaving(true);
    try {
      const res = await fetch("/api/mitra/complaints", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: replyTarget.id,
          status: replyStatus,
          mitra_reply: replyText,
        }),
      });
      if (!res.ok) {
        toast({ title: "Gagal menyimpan balasan", type: "error" });
        return;
      }
      setReplyTarget(null);
      toast({ title: "Balasan & status disimpan", type: "success" });
      void loadComplaints();
    } finally {
      setSaving(false);
    }
  };

  const filtered = complaints.filter((c) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "resolved") return c.status === "resolved" || c.status === "closed";
    return c.status === statusFilter;
  });

  const openCount = complaints.filter((c) => c.status === "open").length;
  const progressCount = complaints.filter((c) => c.status === "in_progress").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">Komplain Penghuni</h1>
          <p className="text-sm text-zinc-500">
            Kelola keluhan fasilitas atau kamar yang dikirim langsung oleh penghuni kos Anda.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Badge variant="warning">{openCount} Menunggu</Badge>
          <Badge variant="outline">{progressCount} Diproses</Badge>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: `Semua (${complaints.length})` },
          { key: "open", label: `Menunggu (${openCount})` },
          { key: "in_progress", label: `Diproses (${progressCount})` },
          {
            key: "resolved",
            label: `Selesai (${complaints.filter((c) => c.status === "resolved" || c.status === "closed").length})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key as typeof statusFilter)}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              statusFilter === tab.key
                ? "bg-zinc-900 text-white"
                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-40 rounded-2xl bg-zinc-100 animate-pulse" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<MessageSquareWarning className="h-6 w-6" />}
          title="Belum ada komplain penghuni"
          description="Keluhan dari halaman detail kos akan langsung masuk ke daftar ini."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((c) => (
            <Card key={c.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-zinc-500">{c.property_title}</span>
                    {(c.room_name || c.room_label) && (
                      <Badge variant="outline">{c.room_name || c.room_label}</Badge>
                    )}
                    <Badge variant="outline">{c.category}</Badge>
                    <Badge
                      variant={
                        c.status === "resolved" || c.status === "closed"
                          ? "success"
                          : c.status === "in_progress"
                          ? "warning"
                          : "danger"
                      }
                    >
                      {c.status === "open"
                        ? "Menunggu"
                        : c.status === "in_progress"
                        ? "Diproses"
                        : "Selesai"}
                    </Badge>
                  </div>
                  <h2 className="text-base font-bold text-zinc-900">{c.title}</h2>
                  <p className="text-sm text-zinc-600 whitespace-pre-line">{c.description}</p>
                </div>

                <div className="text-xs text-zinc-500 sm:text-right shrink-0 space-y-1">
                  <p className="font-semibold text-zinc-800">{c.sender_name}</p>
                  <p>{formatDateID(c.created_at)}</p>
                  {c.sender_whatsapp && (
                    <a
                      href={buildWhatsAppUrl(
                        c.sender_whatsapp,
                        `Halo ${c.sender_name}, kami menindaklanjuti komplain "${c.title}" di ${c.property_title}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                    >
                      <Phone className="h-3 w-3" />
                      {c.sender_whatsapp}
                    </a>
                  )}
                </div>
              </div>

              {c.mitra_reply && (
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 text-xs text-emerald-900">
                  <span className="font-bold">Catatan / Balasan Anda: </span>
                  {c.mitra_reply}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100">
                {c.status === "open" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openReplyModal(c, "in_progress")}
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    Proses &amp; Balas
                  </Button>
                )}
                {c.status !== "resolved" && c.status !== "closed" && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => openReplyModal(c, "resolved")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Tandai Selesai
                  </Button>
                )}
                {c.status === "in_progress" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleQuickStatus(c.id, "open")}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Kembalikan ke Menunggu
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(replyTarget)}
        onClose={() => setReplyTarget(null)}
        title={replyStatus === "resolved" ? "Selesaikan Komplain" : "Proses Komplain"}
        description={replyTarget ? `${replyTarget.title} — ${replyTarget.sender_name}` : ""}
      >
        <form onSubmit={handleSubmitReply} className="space-y-4">
          <Textarea
            label="Balasan / Catatan Penanganan untuk Penghuni"
            rows={3}
            placeholder="Contoh: Teknisi AC sudah dijadwalkan datang besok pukul 10.00 WIB."
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
          />
          <Button type="submit" className="w-full" isLoading={saving}>
            {replyStatus === "resolved" ? "Simpan & Tandai Selesai" : "Simpan & Tandai Diproses"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
