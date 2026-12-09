import { z } from "zod";
import { SOURCE_IDS } from "@/core/systems";
import { NAME_PATTERN } from "@/core/validate";
import { getStore } from "./redis";

/** Session ids are made by the script: 24 alphanumerics (bash) or 32 hex digits (PowerShell). */
export const LIVE_SESSION_PATTERN = /^[A-Za-z0-9]{20,40}$/;
export const LIVE_TTL_SECONDS = 6 * 60 * 60;
const MAX_EVENTS = 1200;

const count = z.number().int().min(0).max(100_000);

export const liveEventSchema = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("start"),
    id: z.string().regex(/^[0-9A-Za-z]{8,12}$/),
    action: z.enum(["install", "update", "uninstall"]),
    total: count,
  }),
  z.object({
    t: z.literal("item"),
    n: z.string().regex(NAME_PATTERN),
    src: z.enum(SOURCE_IDS),
    pkg: z.string().max(128).regex(/^[A-Za-z0-9@+._/:-]+$/),
    s: z.enum(["run", "ok", "skip", "fail"]),
    d: count,
  }),
  z.object({
    t: z.literal("done"),
    ok: count,
    skip: count,
    fail: count,
    secs: count,
    reboot: z.union([z.literal(0), z.literal(1)]),
  }),
]);

export type LiveEvent = z.infer<typeof liveEventSchema>;
/** Stored event: the event plus the server time it arrived. */
export type StoredLiveEvent = LiveEvent & { at: number };

const key = (sid: string) => `live:${sid}`;

export async function pushLiveEvent(sid: string, event: LiveEvent, now = Date.now()): Promise<boolean> {
  const store = getStore();
  if (!store?.push) return false;
  await store.push(key(sid), { ...event, at: now }, { ex: LIVE_TTL_SECONDS, max: MAX_EVENTS });
  return true;
}

export async function readLiveEvents(sid: string): Promise<StoredLiveEvent[] | null> {
  const store = getStore();
  if (!store?.list) return null;
  const raw = await store.list<unknown>(key(sid));
  // Re-validate what comes out of storage.
  return raw.flatMap((e) => {
    const parsed = liveEventSchema.safeParse(e);
    const at = typeof (e as { at?: unknown })?.at === "number" ? (e as { at: number }).at : 0;
    return parsed.success ? [{ ...parsed.data, at }] : [];
  });
}
