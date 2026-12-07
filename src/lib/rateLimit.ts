import { ApiError } from "./api";

/**
 * Fixed-window in-memory rate limiter. Good for a single instance launch;
 * swap for Redis (e.g. Upstash) when running more than one server instance.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowSec: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return;
  }
  b.count += 1;
  if (b.count > limit) {
    const wait = Math.ceil((b.resetAt - now) / 1000);
    throw new ApiError(429, `Too many attempts. Please wait ${wait} seconds and try again.`, "RATE_LIMITED");
  }
  if (buckets.size > 50_000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }
}
