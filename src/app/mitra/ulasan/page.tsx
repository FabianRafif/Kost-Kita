"use client";

import * as React from "react";
import Link from "next/link";
import { Star, MessageSquareReply, ExternalLink } from "lucide-react";
import { cn, formatDateID } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";

interface MitraReviewRow {
  id: string;
  property_title: string;
  property_slug: string;
  reviewer_name: string;
  room_name: string;
  rating: number;
  comment: string;
  is_verified_tenant: boolean;
  owner_reply: string | null;
  created_at: string;
}

export default function MitraUlasanPage() {
  const { toast } = useToast();
  const [reviews, setReviews] = React.useState<MitraReviewRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [replyTarget, setReplyTarget] = React.useState<MitraReviewRow | null>(null);
  const [replyText, setReplyText] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadReviews = React.useCallback(async () => {
    try {
      const res = await fetch("/api/mitra/reviews");
      if (!res.ok) return;
      const data = await res.json();
      setReviews(data.reviews ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadReviews();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadReviews();
      }
    }, 15000);
    const onFocus = () => void loadReviews();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadReviews]);

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    setSaving(true);
    try {
      const res = await fetch("/api/mitra/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: replyTarget.id,
          owner_reply: replyText,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast({ title: "Gagal menyimpan balasan", description: err.error, type: "error" });
        return;
      }
      setReplyTarget(null);
      toast({ title: "Balasan ulasan berhasil disimpan", type: "success" });
      void loadReviews();
    } finally {
      setSaving(false);
    }
  };

  const avgScore =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + Number(r.rating), 0) / reviews.length).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900">Ulasan Penghuni</h1>
          <p className="text-sm text-zinc-500">
            Pantau rating dan ulasan asli yang masuk ke properti kos Anda, lalu berikan balasan.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="py-1 px-3">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>{avgScore} ({reviews.length} ulasan)</span>
          </Badge>
        </div>
      </div>

      {loading ? (
        <div className="h-40 rounded-2xl bg-zinc-100 animate-pulse" />
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={<Star className="h-6 w-6" />}
          title="Belum ada ulasan penghuni"
          description="Ulasan yang dikirim penghuni di halaman detail kos akan langsung muncul di sini."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {reviews.map((rev) => (
            <Card key={rev.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/kos/${rev.property_slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0F5BFF] hover:underline"
                    >
                      {rev.property_title}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    {rev.room_name && <Badge variant="outline">{rev.room_name}</Badge>}
                    {rev.is_verified_tenant && (
                      <Badge variant="success">Penghuni Terverifikasi</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-sm font-bold text-zinc-900">{rev.reviewer_name}</span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={cn(
                            "h-3.5 w-3.5",
                            star <= rev.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-zinc-200"
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-zinc-600 leading-relaxed">{rev.comment}</p>
                </div>

                <span className="text-xs text-zinc-400 shrink-0">
                  {formatDateID(rev.created_at)}
                </span>
              </div>

              {rev.owner_reply && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs text-slate-800">
                  <span className="font-bold">Balasan Anda: </span>
                  {rev.owner_reply}
                </div>
              )}

              <div className="pt-2 border-t border-zinc-100">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setReplyTarget(rev);
                    setReplyText(rev.owner_reply ?? "");
                  }}
                >
                  <MessageSquareReply className="h-3.5 w-3.5" />
                  {rev.owner_reply ? "Ubah Balasan" : "Balas Ulasan"}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(replyTarget)}
        onClose={() => setReplyTarget(null)}
        title="Balas Ulasan Penghuni"
        description={
          replyTarget ? `${replyTarget.reviewer_name} · ${replyTarget.property_title}` : ""
        }
      >
        <form onSubmit={handleSubmitReply} className="space-y-4">
          <Textarea
            label="Balasan Pemilik Kos"
            rows={3}
            required
            placeholder="Terima kasih atas ulasannya! Kami senang Anda nyaman tinggal di sini..."
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
          />
          <Button type="submit" className="w-full" isLoading={saving}>
            Simpan Balasan
          </Button>
        </form>
      </Modal>
    </div>
  );
}
