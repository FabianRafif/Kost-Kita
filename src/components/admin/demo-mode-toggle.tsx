"use client";

import * as React from "react";
import { Sparkles, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

export function DemoModeToggle({ onChanged }: { onChanged?: () => void }) {
  const { toast } = useToast();
  const [allowed, setAllowed] = React.useState(false);
  const [enabled, setEnabled] = React.useState(true);
  const [demoCount, setDemoCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [toggling, setToggling] = React.useState(false);

  const load = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/demo", { cache: "no-store" });
      if (res.status === 403 || !res.ok) {
        setAllowed(false);
        return;
      }
      const data = await res.json();
      setAllowed(true);
      setEnabled(Boolean(data.enabled));
      setDemoCount(Number(data.demoCount ?? 0));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (loading || !allowed) return null;

  const handleToggle = async () => {
    setToggling(true);
    try {
      const next = !enabled;
      const res = await fetch("/api/admin/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: next }),
      });
      if (!res.ok) {
        toast({ title: "Gagal mengubah status akun demo", type: "error" });
        return;
      }
      setEnabled(next);
      toast({
        title: next
          ? "Akun & Listing Demo Diaktifkan"
          : "Akun & Listing Demo Dinonaktifkan",
        description: next
          ? "Seluruh properti demo langsung muncul kembali secara realtime di web & aplikasi."
          : "Seluruh properti demo langsung disembunyikan secara realtime tanpa refresh.",
        type: "success",
      });
      onChanged?.();
    } finally {
      setToggling(false);
    }
  };

  return (
    <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-amber-200 bg-amber-50/60">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
          <p className="text-sm font-bold text-zinc-900">
            Kontrol Realtime Akun &amp; Properti Demo ({demoCount} kos demo)
          </p>
          <Badge variant={enabled ? "success" : "default"}>
            {enabled ? "AKTIF (Tampil)" : "NONAKTIF (Tersembunyi)"}
          </Badge>
        </div>
        <p className="text-xs text-zinc-600">
          Saat dinonaktifkan, seluruh properti demo langsung hilang secara realtime di website, peta, dan aplikasi Android tanpa perlu refresh.
        </p>
      </div>
      <Button
        size="sm"
        variant={enabled ? "danger" : "primary"}
        isLoading={toggling}
        onClick={() => void handleToggle()}
        className="shrink-0"
      >
        {enabled ? (
          <>
            <EyeOff className="h-4 w-4" />
            Nonaktifkan Demo
          </>
        ) : (
          <>
            <Eye className="h-4 w-4" />
            Aktifkan Demo
          </>
        )}
      </Button>
    </Card>
  );
}
