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

export function emitRealtimeEvent(
  topic: RealtimeTopic,
  payload?: { entityId?: string; ownerId?: string }
): void {
  const event: RealtimeEvent = {
    topic,
    entityId: payload?.entityId,
    ownerId: payload?.ownerId,
    timestamp: Date.now(),
  };
  getBus().emit("change", event);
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
