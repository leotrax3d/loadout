import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/loadouts/route";
import { GET } from "@/app/api/script/[file]/route";
import { canonicalJson, type LoadoutConfig } from "@/core/config";
import { SHORT_ID_PATTERN, shortIdFor } from "@/core/shortid";
import { GET as getLoadout } from "@/app/api/loadouts/[id]/route";
import { countLinks, LOADOUT_TTL_SECONDS, loadLoadout, saveLoadout, type StoredLoadout } from "@/lib/loadouts";
import { setStore, type KeyValueStore } from "@/lib/redis";
import { isPowerShellClient, isScriptClient, SCRIPT_CLIENT_UA_HEADER } from "@/lib/script-client";

class TestStore implements KeyValueStore {
  data = new Map<string, unknown>();
  ttl = new Map<string, number | undefined>();
  async get<T>(key: string) {
    return (this.data.get(key) as T) ?? null;
  }
  async set(key: string, value: unknown, opts?: { nx?: boolean; ex?: number }) {
    if (opts?.nx && this.data.has(key)) return null;
    this.data.set(key, structuredClone(value));
    this.ttl.set(key, opts?.ex);
    return "OK";
  }
  async incr(key: string) {
    const n = ((this.data.get(key) as number) ?? 0) + 1;
    this.data.set(key, n);
    return n;
  }
}

const config: LoadoutConfig = {
  v: 1,
  system: "debian",
  lang: "en",
  items: [
    { source: "apt", pkg: "git", name: "Git", app: "git" },
    { source: "flatpak", pkg: "org.mozilla.firefox", name: "Firefox", app: "firefox" },
  ],
};

function post(body: unknown, ip = "1.2.3.4") {
  return POST(
    new Request("http://test/api/loadouts", {
      method: "POST",
      headers: { "content-type": "application/json", "x-real-ip": ip },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function get(file: string, ua = "curl/8.5.0", query = "") {
  return GET(new Request(`http://test/${file}${query}`, { headers: { "user-agent": ua } }), {
    params: Promise.resolve({ file }),
  });
}

let store: TestStore;
beforeEach(() => {
  store = new TestStore();
  setStore(store);
});

describe("short ids", () => {
  it("are content-derived base62 ids of 8 characters", async () => {
    const id = await shortIdFor(canonicalJson(config));
    expect(id).toMatch(SHORT_ID_PATTERN);
    expect(id).toHaveLength(8);
    expect(await shortIdFor(canonicalJson({ ...config, items: [...config.items].reverse() }))).toBe(id);
    expect(await shortIdFor(canonicalJson({ ...config, lang: "de" }))).not.toBe(id);
  });
});

describe("POST /api/loadouts", () => {
  it("stores a config and is idempotent", async () => {
    const a = await post(config);
    expect(a.status).toBe(201);
    const { id } = (await a.json()) as { id: string };
    const b = await post({ ...config, items: [...config.items].reverse() }, "5.6.7.8");
    expect(((await b.json()) as { id: string }).id).toBe(id);
    expect([...store.data.keys()].filter((k) => k.startsWith("loadout:"))).toHaveLength(1);
  });

  it("rejects invalid and malicious configs", async () => {
    expect((await post("{nope", "9.9.9.1")).status).toBe(400);
    const evil = { ...config, items: [{ source: "apt", pkg: "git; rm -rf /", name: "Git" }] };
    expect((await post(evil, "9.9.9.2")).status).toBe(400);
    const wrongSystem = { ...config, items: [{ source: "winget", pkg: "Git.Git", name: "Git" }] };
    expect((await post(wrongSystem, "9.9.9.3")).status).toBe(400);
    expect(store.data.size).toBe(0);
  });

  it("rate-limits per IP", async () => {
    let last = 0;
    for (let i = 0; i < 25; i++) last = (await post(config, "10.0.0.1")).status;
    expect(last).toBe(429);
  });

  it("answers 503 without storage", async () => {
    setStore(null);
    expect((await post(config, "10.0.0.2")).status).toBe(503);
  });
});

describe("expiry", () => {
  it("stores links for 7 days and renews them when saved again", async () => {
    const id = await saveLoadout(config, new Date("2026-01-01T00:00:00Z"));
    expect(store.ttl.get(`loadout:${id}`)).toBe(LOADOUT_TTL_SECONDS);
    const first = store.data.get(`loadout:${id}`) as StoredLoadout;
    expect(first.expires).toBe("2026-01-08T00:00:00.000Z");
    await saveLoadout(config, new Date("2026-01-05T00:00:00Z"));
    expect((store.data.get(`loadout:${id}`) as StoredLoadout).expires).toBe("2026-01-12T00:00:00.000Z");
  });

  it("treats expired records as gone, also old ones without an expiry", async () => {
    store.data.set("loadout:Expired1", { config, generator: "1", created: "2020-01-01", expires: "2020-01-08T00:00:00Z" });
    store.data.set("loadout:OldOne12", { config, generator: "1", created: "2020-01-01" });
    expect(await loadLoadout("Expired1")).toBeNull();
    expect(await loadLoadout("OldOne12")).toBeNull();
  });
});

describe("link counter", () => {
  it("counts new links only", async () => {
    expect(await countLinks()).toBe(0);
    await saveLoadout(config);
    await saveLoadout(config);
    await saveLoadout({ ...config, system: "arch", items: [{ source: "pacman", pkg: "git", name: "Git", app: "git" }] });
    expect(await countLinks()).toBe(2);
  });
});

describe("GET /api/loadouts/[id]", () => {
  const load = (id: string) =>
    getLoadout(new Request(`http://test/api/loadouts/${id}`, { headers: { "x-real-ip": "12.0.0.1" } }), {
      params: Promise.resolve({ id }),
    });

  it("returns the config of a saved loadout", async () => {
    const { id } = (await (await post(config, "12.0.0.2")).json()) as { id: string };
    const res = await load(id);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { config: typeof config; expires: string };
    expect(body.config.system).toBe("debian");
    expect(Date.parse(body.expires)).toBeGreaterThan(Date.now());
  });

  it("answers 404 for unknown and malformed ids", async () => {
    expect((await load("zzzzzzzz")).status).toBe(404);
    expect((await load("../etc")).status).toBe(404);
  });
});

describe("GET script", () => {
  it("serves the stored loadout as a script", async () => {
    const { id } = (await (await post(config, "11.0.0.1")).json()) as { id: string };
    const res = await get(id);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    const body = await res.text();
    expect(body.startsWith("#!/usr/bin/env bash")).toBe(true);
    expect(body).toContain(`# Edit: https://loadout-opal.vercel.app/${id}`);
    expect(await (await get(id, "curl/8", "?action=update")).text()).toContain("LOADOUT_DEFAULT_ACTION='update'");
    expect((await get(`${id}.sh`)).headers.get("cache-control")).toContain("s-maxage");
  });

  it("refuses the wrong extension and unknown ids with a failing script", async () => {
    const { id } = (await (await post(config, "11.0.0.2")).json()) as { id: string };
    const wrong = await (await get(`${id}.ps1`, "PowerShell/7.4")).text();
    expect(wrong).toContain("throw");
    const missing = await get("zzzzzzzz");
    expect(missing.headers.get("x-loadout-error")).toBe("1");
    expect(await missing.text()).toContain("exit 1");
    expect(await (await get("zzzzzzzz", "Mozilla/5.0 WindowsPowerShell/5.1")).text()).toContain("throw");
  });
});

describe("user agent detection", () => {
  it.each([
    ["curl/8.5.0", true],
    ["Wget/1.21.4", true],
    ["Mozilla/5.0 (Windows NT 10.0; Microsoft Windows 10.0.19045; en-US) PowerShell/7.4.6", true],
    ["Mozilla/5.0 (Windows NT; Windows NT 10.0; de-DE) WindowsPowerShell/5.1.19041.1", true],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", false],
    [null, true],
  ])("%s → script: %s", (ua, expected) => {
    expect(isScriptClient(ua, "text/html")).toBe(expected);
    if (ua) expect(new RegExp(`^${SCRIPT_CLIENT_UA_HEADER}$`).test(ua)).toBe(expected);
  });

  it("detects PowerShell", () => {
    expect(isPowerShellClient("Mozilla/5.0 WindowsPowerShell/5.1")).toBe(true);
    expect(isPowerShellClient("curl/8")).toBe(false);
  });
});
