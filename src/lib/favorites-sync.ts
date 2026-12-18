import type { Property } from "@/types/database";

const STORAGE_KEY = "kostkita_fav_optimistic_v1";
const TTL_MS = 15_000;

interface OptimisticStore {
  added: Record<string, { property: Property; ts: number }>;
  removed: Record<string, number>;
}

function readStore(): OptimisticStore {
  if (typeof window === "undefined") return { added: {}, removed: {} };
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { added: {}, removed: {} };
    const parsed = JSON.parse(raw) as OptimisticStore;
    const now = Date.now();
    const added: OptimisticStore["added"] = {};
    const removed: OptimisticStore["removed"] = {};
    for (const [id, entry] of Object.entries(parsed.added ?? {})) {
      if (now - entry.ts < TTL_MS) added[id] = entry;
    }
    for (const [id, ts] of Object.entries(parsed.removed ?? {})) {
      if (now - ts < TTL_MS) removed[id] = ts;
    }
    return { added, removed };
  } catch {
    return { added: {}, removed: {} };
  }
}

function writeStore(store: OptimisticStore) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordOptimisticFavorite(property: Property, favorited: boolean) {
  const store = readStore();
  const now = Date.now();
  if (favorited) {
    delete store.removed[property.id];
    store.added[property.id] = { property, ts: now };
  } else {
    delete store.added[property.id];
    store.removed[property.id] = now;
  }
  writeStore(store);
}

export function clearOptimisticFavorite(propertyId: string) {
  const store = readStore();
  delete store.added[propertyId];
  delete store.removed[propertyId];
  writeStore(store);
}

export function applyOptimisticFavorites(serverList: Property[]): Property[] {
  const store = readStore();
  const filtered = serverList.filter((p) => !store.removed[p.id]);
  const existingIds = new Set(filtered.map((p) => p.id));
  const prepended = Object.values(store.added)
    .sort((a, b) => b.ts - a.ts)
    .map((entry) => entry.property)
    .filter((p) => !existingIds.has(p.id));
  return [...prepended, ...filtered];
}
