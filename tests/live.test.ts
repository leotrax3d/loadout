import { beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/live/[sid]/route";
import { generateScript } from "@/core/generators";
import type { LoadoutConfig } from "@/core/config";
import { setStore } from "@/lib/redis";

class ListStore {
  data = new Map<string, unknown>();
  ttl = new Map<string, number>();
  async get<T>(key: string) {
    return (this.data.get(key) as T) ?? null;
  }
  async set(key: string, value: unknown) {
    this.data.set(key, value);
    return "OK";
  }
  async push(key: string, value: unknown, opts: { ex: number; max: number }) {
    const list = ((this.data.get(key) as unknown[]) ?? []).concat([value]).slice(-opts.max);
    this.data.set(key, list);
    this.ttl.set(key, opts.ex);
  }
  async list<T>(key: string) {
    return ((this.data.get(key) as T[]) ?? []) as T[];
  }
}

const SID = "AbCdEfGhIjKlMnOpQrStUvWx";
const ctx = (sid = SID) => ({ params: Promise.resolve({ sid }) });
const post = (body: unknown, sid = SID) =>
  POST(
    new Request(`http://test/api/live/${sid}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": "20.0.0.1" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    ctx(sid),
  );
const get = (sid = SID) => GET(new Request(`http://test/api/live/${sid}`, { headers: { "x-real-ip": "20.0.0.2" } }), ctx(sid));

let store: ListStore;
beforeEach(() => {
  store = new ListStore();
  setStore(store);
});

describe("/api/live/[sid]", () => {
  it("stores valid events with an expiry and returns them in order", async () => {
    expect((await post({ t: "start", id: "AbCd1234", action: "install", total: 2 })).status).toBe(204);
    expect((await post({ t: "item", n: "Git", src: "apt", pkg: "git", s: "ok", d: 3 })).status).toBe(204);
    expect((await post({ t: "done", ok: 1, skip: 0, fail: 0, secs: 4, reboot: 0 })).status).toBe(204);
    expect(store.ttl.get(`live:${SID}`)).toBe(6 * 60 * 60);
    const body = (await (await get()).json()) as { events: { t: string }[] };
    expect(body.events.map((e) => e.t)).toEqual(["start", "item", "done"]);
  });

  it("rejects bad sessions and events", async () => {
    expect((await post({ t: "done", ok: 0, skip: 0, fail: 0, secs: 0, reboot: 0 }, "short")).status).toBe(404);
    expect((await post("{nope")).status).toBe(400);
    expect((await post({ t: "item", n: "$(id)", src: "apt", pkg: "git", s: "ok", d: 1 })).status).toBe(400);
    expect((await post({ t: "item", n: "Git", src: "evil", pkg: "git", s: "ok", d: 1 })).status).toBe(400);
    expect((await post({ t: "start", id: "../x", action: "install", total: 1 })).status).toBe(400);
    expect((await post("x".repeat(5000))).status).toBe(413);
    expect(store.data.size).toBe(0);
    expect((await get("../../etc")).status).toBe(404);
  });
});

describe("generated scripts", () => {
  const linux: LoadoutConfig = { v: 1, system: "arch", lang: "en", items: [{ source: "pacman", pkg: "git", name: "Git", app: "git" }] };
  const windows: LoadoutConfig = { v: 1, system: "windows", lang: "en", items: [{ source: "winget", pkg: "Git.Git", name: "Git", app: "git" }] };

  it("report live progress only when generated for a short link", () => {
    const withLive = generateScript(linux, { date: "2026-01-01", live: { base: "https://x.dev", id: "AbCd1234" } });
    expect(withLive).toContain("LOADOUT_LIVE_BASE='https://x.dev'");
    expect(withLive).toContain("--no-live");
    expect(generateScript(linux, { date: "2026-01-01" })).toContain("LOADOUT_LIVE_BASE=''");
    const ps = generateScript(windows, { date: "2026-01-01", live: { base: "https://x.dev", id: "AbCd1234" } });
    expect(ps).toContain("$LoadoutLiveBase = 'https://x.dev'");
    expect(ps).toContain("[switch]$NoLive");
  });

  it("refuse unsafe live options", () => {
    expect(() => generateScript(linux, { date: "2026-01-01", live: { base: "https://x.dev/'$(id)'", id: "AbCd1234" } })).toThrow();
    expect(() => generateScript(linux, { date: "2026-01-01", live: { base: "https://x.dev", id: "a b" } })).toThrow();
  });
});
