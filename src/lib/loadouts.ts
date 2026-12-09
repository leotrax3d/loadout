import { canonicalJson, GENERATOR_VERSION, safeParseConfig, type LoadoutConfig } from "@/core/config";
import { SHORT_ID_PATTERN, shortIdFor } from "@/core/shortid";
import { getStore } from "./redis";

export interface StoredLoadout {
  config: LoadoutConfig;
  /** Generator version at the time of saving (scripts are always generated with the current one). */
  generator: string;
  created: string;
}

const key = (id: string) => `loadout:${id}`;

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
    };
    const created = await store.set(key(id), record, { nx: true });
    if (created) return id;
    // Key exists: same content → same id. Different content (hash prefix collision) → longer id.
    const existing = await store.get<StoredLoadout>(key(id));
    if (existing && canonicalJson(existing.config) === canonical) return id;
  }
  throw new Error("could not allocate id");
}

const cache = new Map<string, StoredLoadout>();

export async function loadLoadout(id: string): Promise<StoredLoadout | null> {
  if (!SHORT_ID_PATTERN.test(id)) return null;
  const hit = cache.get(id);
  if (hit) return hit;
  const store = getStore();
  if (!store) throw new StoreUnavailableError("no store configured");
  const record = await store.get<StoredLoadout>(key(id));
  if (!record) return null;
  // Stored data is re-validated: never trust what comes out of storage either.
  const config = safeParseConfig(record.config);
  if (!config) return null;
  const result = { ...record, config };
  if (cache.size > 500) cache.clear();
  cache.set(id, result); // immutable, safe to cache per instance
  return result;
}
