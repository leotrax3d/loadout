import { canonicalJson, GENERATOR_VERSION, safeParseConfig, type LoadoutConfig } from "@/core/config";
import { SHORT_ID_PATTERN, shortIdFor } from "@/core/shortid";
import { getStore } from "./redis";

export interface StoredLoadout {
  config: LoadoutConfig;
  /** Generator version at the time of saving (scripts are always generated with the current one). */
  generator: string;
  created: string;
  /** ISO timestamp after which the link is gone. Missing on records from before expiry existed. */
  expires?: string;
}

/** Short links live for 7 days; saving the same loadout again renews them. */
export const LOADOUT_TTL_SECONDS = 7 * 24 * 60 * 60;

const key = (id: string) => `loadout:${id}`;

const LINK_COUNTER = "stats:links";

/** How many install links were created so far (null without a store). */
export async function countLinks(): Promise<number | null> {
  const store = getStore();
  if (!store) return null;
  const n = await store.get<number | string>(LINK_COUNTER);
  return Number(n ?? 0) || 0;
}

export class StoreUnavailableError extends Error {}

/** Saves a (validated) config and returns its content-derived id. Idempotent. */
export async function saveLoadout(config: LoadoutConfig, now = new Date()): Promise<string> {
  const store = getStore();
  if (!store) throw new StoreUnavailableError("no store configured");
  const canonical = canonicalJson(config);
  for (const length of [8, 10, 12]) {
    const id = await shortIdFor(canonical, length);
    const record: StoredLoadout = {
      config: JSON.parse(canonical) as LoadoutConfig,
      generator: GENERATOR_VERSION,
      created: now.toISOString().slice(0, 10),
      expires: new Date(now.getTime() + LOADOUT_TTL_SECONDS * 1000).toISOString(),
    };
    const created = await store.set(key(id), record, { nx: true, ex: LOADOUT_TTL_SECONDS });
    if (created) {
      // Counts new links only; a failed count never blocks the link.
      await store.incr?.(LINK_COUNTER).catch(() => undefined);
      return id;
    }
    // Key exists: same content → same id (renewed). Different content (hash prefix collision) → longer id.
    const existing = await store.get<StoredLoadout>(key(id));
    if (existing && canonicalJson(existing.config) === canonical) {
      await store.set(key(id), record, { ex: LOADOUT_TTL_SECONDS });
      cache.delete(id);
      return id;
    }
  }
  throw new Error("could not allocate id");
}

const cache = new Map<string, StoredLoadout>();

function isExpired(record: StoredLoadout, now = Date.now()): boolean {
  return expiresAt(record) <= now;
}

/** Records saved before expiry existed count from their creation day. */
export function expiresAt(record: StoredLoadout): number {
  return record.expires ? Date.parse(record.expires) : Date.parse(record.created) + LOADOUT_TTL_SECONDS * 1000;
}

export async function loadLoadout(id: string): Promise<StoredLoadout | null> {
  if (!SHORT_ID_PATTERN.test(id)) return null;
  const hit = cache.get(id);
  if (hit && !isExpired(hit)) return hit;
  cache.delete(id);
  const store = getStore();
  if (!store) throw new StoreUnavailableError("no store configured");
  const record = await store.get<StoredLoadout>(key(id));
  if (!record || isExpired(record)) return null;
  // Stored data is re-validated: never trust what comes out of storage either.
  const config = safeParseConfig(record.config);
  if (!config) return null;
  const result = { ...record, config };
  if (cache.size > 500) cache.clear();
  cache.set(id, result); // content is immutable; expiry is checked on every hit
  return result;
}
