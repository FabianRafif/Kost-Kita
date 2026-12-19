"use client";

import * as React from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import type { NotificationFeedItem } from "@/app/api/notifications/feed/route";

const SEEN_KEY = "kostkita_web_seen_notifs";

export function NotificationBell() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<NotificationFeedItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const getSeenSet = (): Set<string> => {
    if (typeof window === "undefined") return new Set();
    try {
      const raw = window.localStorage.getItem(SEEN_KEY);
      return new Set(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set();
    }
  };

  const markAllSeen = (list: NotificationFeedItem[]) => {
    if (typeof window === "undefined") return;
    try {
      const seen = getSeenSet();
      for (const item of list) seen.add(item.id);
      const trimmed = Array.from(seen).slice(-50);
      window.localStorage.setItem(SEEN_KEY, JSON.stringify(trimmed));
      setUnreadCount(0);
    } catch {
      // Ignore storage errors
    }
  };

  React.useEffect(() => {
    let cancelled = false;
    const isAndroidWebView =
      typeof window !== "undefined" &&
      Boolean((window as unknown as { AndroidShare?: unknown }).AndroidShare);

    const poll = async (showNewToast: boolean) => {
      try {
        const res = await fetch("/api/notifications/feed", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { items?: NotificationFeedItem[] };
        const nextItems = data.items ?? [];
        if (cancelled) return;

        setItems(nextItems);
        const seen = getSeenSet();
        const unseen = nextItems.filter((i) => !seen.has(i.id));
        setUnreadCount(unseen.length);

        if (showNewToast && !isAndroidWebView && unseen.length > 0) {
          const first = unseen[0];
          toast({ title: first.title, description: first.body, type: "info" });
          seen.add(first.id);
          window.localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(seen).slice(-50)));
        }
      } catch {
        // Ignore transient network errors
      }
    };

    void poll(false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void poll(true);
      }
    }, 30_000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [toast]);

  React.useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next && items.length > 0) markAllSeen(items);
        }}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
        aria-label="Notifikasi"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-50">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
            <p className="text-xs font-bold text-slate-900">Notifikasi</p>
            <span className="text-[11px] text-slate-400">{items.length} terbaru</span>
          </div>
          {items.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-500">Belum ada notifikasi baru.</p>
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto">
              {items.map((item) => (
                <Link
                  key={item.id}
                  href={item.url}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl p-2.5 hover:bg-slate-50 transition-colors"
                >
                  <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">{item.body}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
