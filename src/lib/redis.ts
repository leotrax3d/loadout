import { Redis } from "@upstash/redis";

/**
 * Upstash Redis via REST. The Vercel Marketplace integration provides
 * KV_REST_API_URL / KV_REST_API_TOKEN; plain Upstash uses UPSTASH_REDIS_REST_*.
 * Without credentials (local development) an in-memory store is used.
 */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, opts?: { nx?: boolean; ex?: number }): Promise<unknown>;
  /** Appends to a list, keeps the last `max` entries and (re)sets the expiry. */
  push?(key: string, value: unknown, opts: { ex: number; max: number }): Promise<void>;
  /** Returns a list (oldest first). */
  list?<T>(key: string): Promise<T[]>;
  /** Increments a counter (no expiry) and returns the new value. */
  incr?(key: string): Promise<number>;
}

// Kept on globalThis: route handlers and pages are separate bundles with separate module state.
const globalStore = globalThis as unknown as { __loadoutStore?: KeyValueStore | null };

class MemoryStore implements KeyValueStore {
  private data = new Map<string, { value: unknown; expires?: number }>();
  async push(key: string, value: unknown, opts: { ex: number; max: number }) {
    const list = ((await this.get<unknown[]>(key)) ?? []).concat([structuredClone(value)]).slice(-opts.max);
    this.data.set(key, { value: list, expires: Date.now() + opts.ex * 1000 });
  }
  async list<T>(key: string) {
    return ((await this.get<T[]>(key)) ?? []) as T[];
  }
  async incr(key: string) {
    const next = ((await this.get<number>(key)) ?? 0) + 1;
    this.data.set(key, { value: next });
    return next;
  }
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
      push: async (key, value, opts) => {
        const p = redis.pipeline();
        p.rpush(key, value);
        p.ltrim(key, -opts.max, -1);
        p.expire(key, opts.ex);
        await p.exec();
      },
      list: <T,>(key: string) => redis.lrange<T>(key, 0, -1),
      incr: (key) => redis.incr(key),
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
