import { EventEmitter } from "events";

export type RealtimeTopic =
  | "marketplace"
  | "rooms"
  | "payments"
  | "notifications"
  | "subscriptions"
  | "promo"
  | "complaints";

export interface RealtimeEvent {
  topic: RealtimeTopic;
  entityId?: string;
  ownerId?: string;
  timestamp: number;
}

declare global {
  var __kostkitaRealtimeBus: EventEmitter | undefined;
}

function getBus(): EventEmitter {
  if (!global.__kostkitaRealtimeBus) {
    global.__kostkitaRealtimeBus = new EventEmitter();
    global.__kostkitaRealtimeBus.setMaxListeners(200);
  }
  return global.__kostkitaRealtimeBus;
}

async function publishRedisTopicVersion(topic: RealtimeTopic, ts: number) {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return;

  try {
    await fetch(`${url}/set/${encodeURIComponent(`rt:${topic}`)}/${ts}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    // Best-effort cross-instance signal
  }
}

export async function getRedisTopicVersion(topic: RealtimeTopic): Promise<number | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;

  try {
    const res = await fetch(`${url}/get/${encodeURIComponent(`rt:${topic}`)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: string | number | null };
    return data?.result ? Number(data.result) : null;
  } catch {
    return null;
  }
}

export function emitRealtimeEvent(
  topic: RealtimeTopic,
  payload?: { entityId?: string; ownerId?: string }
): void {
  const ts = Date.now();
  const event: RealtimeEvent = {
    topic,
    entityId: payload?.entityId,
    ownerId: payload?.ownerId,
    timestamp: ts,
  };
  getBus().emit("change", event);
  void publishRedisTopicVersion(topic, ts);
}

export function subscribeRealtimeEvents(
  listener: (event: RealtimeEvent) => void
): () => void {
  const bus = getBus();
  bus.on("change", listener);
  return () => {
    bus.off("change", listener);
  };
}
