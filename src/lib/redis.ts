import { Redis } from "@upstash/redis";

/**
 * Upstash Redis via REST. The Vercel Marketplace integration provides
 * KV_REST_API_URL / KV_REST_API_TOKEN; plain Upstash uses UPSTASH_REDIS_REST_*.
 * Without credentials (local development) an in-memory store is used.
 */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, opts?: { nx?: boolean; ex?: number }): Promise<unknown>;
}

// Kept on globalThis: route handlers and pages are separate bundles with separate module state.
const globalStore = globalThis as unknown as { __loadoutStore?: KeyValueStore | null };

class MemoryStore implements KeyValueStore {
  private data = new Map<string, { value: unknown; expires?: number }>();
  async get<T>(key: string) {
    const e = this.data.get(key);
    if (!e || (e.expires && e.expires < Date.now())) return null;
    return structuredClone(e.value) as T;
  }
  async set(key: string, value: unknown, opts?: { nx?: boolean; ex?: number }) {
    if (opts?.nx && (await this.get(key)) !== null) return null;
    this.data.set(key, { value: structuredClone(value), expires: opts?.ex ? Date.now() + opts.ex * 1000 : undefined });
    return "OK";
  }
}

export function getRedis(): Redis | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token, automaticDeserialization: true });
}

export function getStore(): KeyValueStore | null {
  if (globalStore.__loadoutStore !== undefined) return globalStore.__loadoutStore;
  let store: KeyValueStore | null;
  const redis = getRedis();
  if (redis) {
    store = {
      get: (key) => redis.get(key),
      set: (key, value, opts) =>
        opts?.nx
          ? opts.ex
            ? redis.set(key, value, { nx: true, ex: opts.ex })
            : redis.set(key, value, { nx: true })
          : opts?.ex
            ? redis.set(key, value, { ex: opts.ex })
            : redis.set(key, value),
    };
  } else if (process.env.NODE_ENV !== "production" || process.env.LOADOUT_MEMORY_STORE === "1") {
    store = new MemoryStore();
  } else {
    store = null;
  }
  globalStore.__loadoutStore = store;
  return store;
}

/** For tests. */
export function setStore(s: KeyValueStore | null | undefined) {
  globalStore.__loadoutStore = s;
}
