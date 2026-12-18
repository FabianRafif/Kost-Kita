"use client";

import * as React from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { KostCard } from "@/components/marketplace/kost-card";
import { EmptyState } from "@/components/ui/states";
import { Button } from "@/components/ui/button";
import {
  applyOptimisticFavorites,
  clearOptimisticFavorite,
  recordOptimisticFavorite,
} from "@/lib/favorites-sync";
import type { Property } from "@/types/database";

interface FavoritClientProps {
  initialProperties: Property[];
  isLoggedIn: boolean;
}

export function FavoritClient({ initialProperties, isLoggedIn }: FavoritClientProps) {
  const [properties, setProperties] = React.useState<Property[]>(() =>
    applyOptimisticFavorites(initialProperties)
  );

  React.useEffect(() => {
    setProperties(applyOptimisticFavorites(initialProperties));
  }, [initialProperties]);

  React.useEffect(() => {
    if (!isLoggedIn) return;
    let cancelled = false;
    const syncFresh = async () => {
      try {
        const res = await fetch("/api/marketplace/favorites", {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { properties?: Property[] };
        if (Array.isArray(data.properties) && !cancelled) {
          setProperties(applyOptimisticFavorites(data.properties));
        }
      } catch {
        // Ignore network errors and keep current list
      }
    };
    void syncFresh();
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn]);

  const handleToggleFavorite = async (propertyId: string) => {
    const target = properties.find((p) => p.id === propertyId);
    if (!target) return;

    recordOptimisticFavorite(target, false);
    setProperties((prev) => prev.filter((p) => p.id !== propertyId));

    try {
      const res = await fetch("/api/marketplace/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ property_id: propertyId }),
        keepalive: true,
      });
      if (res.ok) {
        clearOptimisticFavorite(propertyId);
      } else {
        recordOptimisticFavorite(target, true);
        setProperties((prev) => [target, ...prev]);
      }
    } catch {
      recordOptimisticFavorite(target, true);
      setProperties((prev) => [target, ...prev]);
    }
  };

  if (!isLoggedIn) {
    return (
      <EmptyState
        icon={<Heart className="h-6 w-6" />}
        title="Masuk untuk melihat favorit"
        description="Simpan kos incaran kamu agar mudah dibandingkan kapan saja."
        action={
          <Link href="/login?next=/favorit">
            <Button size="sm">Masuk Sekarang</Button>
          </Link>
        }
      />
    );
  }

  if (properties.length === 0) {
    return (
      <EmptyState
        icon={<Heart className="h-6 w-6" />}
        title="Belum ada kos favorit"
        description="Tekan ikon hati pada kartu kos di halaman utama untuk menyimpannya di sini."
        action={
          <Link href="/">
            <Button size="sm" variant="outline">
              Jelajahi Kos
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {properties.map((p) => (
        <KostCard
          key={p.id}
          property={p}
          isFavorited
          onToggleFavorite={(id) => void handleToggleFavorite(id)}
        />
      ))}
    </div>
  );
}
