import { Ratelimit } from "@upstash/ratelimit";
import { getRedis } from "./redis";

const limiters = new Map<string, Ratelimit>();
const memory = new Map<string, { count: number; reset: number }>();

/** Fixed-window fallback when Redis is not configured (single instance only). */
function memoryLimit(key: string, limit: number, windowSec: number) {
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.reset < now) {
    memory.set(key, { count: 1, reset: now + windowSec * 1000 });
    return { success: true, reset: now + windowSec * 1000 };
  }
  entry.count++;
  return { success: entry.count <= limit, reset: entry.reset };
}

export async function rateLimit(
  name: string,
  identifier: string,
  limit: number,
  windowSec: number,
): Promise<{ success: boolean; reset: number }> {
  const redis = getRedis();
  if (!redis) return memoryLimit(`${name}:${identifier}`, limit, windowSec);
  let limiter = limiters.get(name);
  if (!limiter) {
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(limit, `${windowSec} s`),
      prefix: `rl:${name}`,
      analytics: false,
    });
    limiters.set(name, limiter);
  }
  try {
    const r = await limiter.limit(identifier);
    return { success: r.success, reset: r.reset };
  } catch {
    // Never block users because the rate limiter is unavailable.
    return { success: true, reset: Date.now() };
  }
}

export function clientIp(headers: Headers): string {
  return (
    headers.get("x-real-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}
