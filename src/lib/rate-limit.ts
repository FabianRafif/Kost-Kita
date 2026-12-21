interface BucketEntry {
  count: number;
  resetAt: number;
}

declare global {
  var __rateLimitStore: Map<string, BucketEntry> | undefined;
}

const store: Map<string, BucketEntry> =
  global.__rateLimitStore ?? new Map<string, BucketEntry>();
if (!global.__rateLimitStore) {
  global.__rateLimitStore = store;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  if (store.size > 2000) {
    for (const [k, v] of store.entries()) {
      if (v.resetAt <= now) store.delete(k);
    }
  }

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Checks rate limit using Upstash Redis REST API when configured
 * (`UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`), with automatic
 * fallback to in-memory limiting for local development or transient errors.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim().replace(/\/+$/, "");
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url || !token) {
    return checkMemoryRateLimit(key, limit, windowMs);
  }

  const redisKey = `rl:${key}`;
  try {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PTTL", redisKey],
      ]),
      cache: "no-store",
    });

    if (!res.ok) {
      return checkMemoryRateLimit(key, limit, windowMs);
    }

    const data = (await res.json()) as Array<{ result?: number }>;
    const count = Number(data?.[0]?.result ?? 1);
    const pttl = Number(data?.[1]?.result ?? -1);

    if (count === 1 || pttl < 0) {
      await fetch(`${url}/pexpire/${encodeURIComponent(redisKey)}/${Math.max(1000, windowMs)}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }).catch(() => {});
    }

    if (count > limit) {
      const ttlMs = pttl > 0 ? pttl : windowMs;
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil(ttlMs / 1000)),
      };
    }

    return { allowed: true, retryAfterSec: 0 };
  } catch {
    return checkMemoryRateLimit(key, limit, windowMs);
  }
}
