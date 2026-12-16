"use client";

import * as React from "react";
import { Bell, CheckCheck } from "lucide-react";
import { formatDateID } from "@/lib/utils";
import type { NotificationItem } from "@/types/database";
import { Card } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";

export default function MitraNotifikasiPage() {
  const [items, setItems] = React.useState<NotificationItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/mitra/notifications");
    if (!res.ok) return;
    const data = await res.json();
    setItems((data.notifications as NotificationItem[]) ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void load();
    }, 0);
    const es = new EventSource("/api/realtime/stream");
    es.onmessage = (e) => {
      try {
        const evt = JSON.parse(e.data);
        if (evt.topic === "notifications") {
          void load();
        }
      } catch {
        // ignore
      }
    };
    return () => {
      clearTimeout(timer);
      es.close();
    };
  }, [load]);

  const markAllRead = async () => {
    await fetch("/api/mitra/notifications", { method: "PATCH" });
    void load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Notifikasi</h1>
          <p className="text-sm text-zinc-500">Pembaruan pembayaran, langganan, kuota, dan calon penyewa.</p>
        </div>
        {items.some((i) => !i.is_read) && (
          <Button size="sm" variant="outline" onClick={markAllRead} className="gap-1.5">
            <CheckCheck className="h-4 w-4" />
            Tandai Semua Dibaca
          </Button>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat notifikasi...</p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="Belum ada notifikasi"
          description="Semua informasi penting mengenai akun mitra akan muncul di sini."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.id}
              className={`p-4 ${!n.is_read ? "border-zinc-900 bg-zinc-50/70" : ""}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">{n.title}</h3>
                  <p className="text-xs text-zinc-600 mt-1">{n.body}</p>
                </div>
                <span className="text-[11px] text-zinc-400 shrink-0">
                  {formatDateID(n.created_at)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
