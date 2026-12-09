/**
 * Checks every package id in the catalog against the live package sources.
 * Usage: npm run catalog:verify [-- --json out.json]
 * Network access required. Not part of CI (external services may be flaky).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Catalog } from "../src/core/catalog-schema";
import type { SourceId } from "../src/core/systems";

const UA = "Loadout-catalog-verifier/1.0 (+https://github.com/leotrax3d/loadout)";
const root = join(import.meta.dirname, "..");
const catalog = JSON.parse(readFileSync(join(root, "src/generated/catalog.json"), "utf8")) as Catalog;

type Result = "ok" | "missing" | "error" | string;

async function get(url: string, init: RequestInit = {}): Promise<Response> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "User-Agent": UA, ...(init.headers ?? {}) },
        redirect: "follow",
        signal: AbortSignal.timeout(20000),
      });
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
        continue;
      }
      return res;
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw new Error(`failed: ${url}`);
}

const SCOOP_REPOS: Record<string, string> = {
  main: "Main",
  extras: "Extras",
  games: "Games",
  java: "Java",
  versions: "Versions",
  "nerd-fonts": "Nerd-fonts",
  nonportable: "Nonportable",
};

let wingetIds: Set<string> | undefined;
let brewNames: Set<string> | undefined;

const checkers: Record<SourceId, (id: string) => Promise<Result>> = {
  async winget(id) {
    // github.com web pages may be unavailable to scripts; use a list of ids, e.g. from
    // `git ls-tree -r --name-only HEAD manifests` of microsoft/winget-pkgs (see build-winget-index).
    const file = process.env.WINGET_IDS_FILE;
    if (!file) return "skipped (set WINGET_IDS_FILE)";
    wingetIds ??= new Set(readFileSync(file, "utf8").split("\n").map((l) => l.trim().toLowerCase()));
    return wingetIds.has(id.toLowerCase()) ? "ok" : "missing";
  },
  async choco(id) {
    const res = await get(`https://community.chocolatey.org/api/v2/FindPackagesById()?id='${encodeURIComponent(id)}'`);
    const text = await res.text();
    return /<entry/.test(text) ? "ok" : res.ok ? "missing" : `http ${res.status}`;
  },
  async scoop(id) {
    const [bucket, name] = id.split("/") as [string, string];
    const res = await get(
      `https://raw.githubusercontent.com/ScoopInstaller/${SCOOP_REPOS[bucket]}/master/bucket/${name}.json`,
      { method: "HEAD" },
    );
    return res.ok ? "ok" : res.status === 404 ? "missing" : `http ${res.status}`;
  },
  async apt(id) {
    const debian = async () => {
      const t = await (await get(`https://packages.debian.org/trixie/${id}`)).text();
      return !/No such package/.test(t) && t.includes(`Package: ${id}`);
    };
    const ubuntu = async () => {
      const series = "https://api.launchpad.net/1.0/ubuntu/noble/amd64";
      const res = await get(
        `https://api.launchpad.net/1.0/ubuntu/+archive/primary?ws.op=getPublishedBinaries&binary_name=${encodeURIComponent(id)}&exact_match=true&distro_arch_series=${series}&ws.size=1`,
      );
      const data = (await res.json()) as { total_size?: number };
      return (data.total_size ?? 0) > 0;
    };
    const [deb, ubu] = await Promise.all([debian(), ubuntu()]);
    if (deb && ubu) return "ok";
    if (deb) return "debian only (not in Ubuntu 24.04)";
    if (ubu) return "ubuntu only (not in Debian 13)";
    return "missing";
  },
  async dnf(id) {
    const res = await get(`https://mdapi.fedoraproject.org/f44/pkg/${encodeURIComponent(id)}`);
    // mdapi answers 400 for unknown package names
    return res.ok ? "ok" : res.status === 400 || res.status === 404 ? "missing (or only a virtual provide)" : `http ${res.status}`;
  },
  async pacman(id) {
    const res = await get(`https://archlinux.org/packages/search/json/?name=${encodeURIComponent(id)}`);
    const data = (await res.json()) as { results: unknown[] };
    return data.results.length ? "ok" : "missing";
  },
  async aur(id) {
    const res = await get(`https://aur.archlinux.org/rpc/v5/info?arg[]=${encodeURIComponent(id)}`);
    const data = (await res.json()) as { resultcount: number };
    return data.resultcount ? "ok" : "missing";
  },
  async flatpak(id) {
    const res = await get(`https://flathub.org/api/v2/appstream/${encodeURIComponent(id)}`);
    return res.ok ? "ok" : res.status === 404 ? "missing" : `http ${res.status}`;
  },
  async snap(id) {
    const name = id.replace(/:classic$/, "");
    const res = await get(`https://api.snapcraft.io/v2/snaps/info/${name}?fields=confinement`, {
      headers: { "Snap-Device-Series": "16" },
    });
    if (!res.ok) return res.status === 404 ? "missing" : `http ${res.status}`;
    const data = (await res.json()) as { "channel-map"?: { confinement?: string }[] };
    const confinement = data["channel-map"]?.[0]?.confinement;
    if ((confinement === "classic") !== id.endsWith(":classic")) return `confinement mismatch (${confinement})`;
    return "ok";
  },
  async brew(id) {
    if (!brewNames) {
      const list = (await (await get("https://formulae.brew.sh/api/formula.json")).json()) as {
        name: string;
        aliases?: string[];
      }[];
      brewNames = new Set(list.flatMap((f) => [f.name, ...(f.aliases ?? [])]));
    }
    return brewNames.has(id) ? "ok" : "missing";
  },
};

async function pool<T>(items: T[], size: number, fn: (t: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    while (queue.length) await fn(queue.shift()!);
  }));
}

const jobs = catalog.apps.flatMap((app) =>
  Object.entries(app.packages).map(([source, id]) => ({ app: app.id, source: source as SourceId, id: id! })),
);
const problems: { app: string; source: string; id: string; result: string }[] = [];
await pool(jobs, 6, async (job) => {
  let result: Result;
  try {
    result = await checkers[job.source](job.id);
  } catch (e) {
    result = `error: ${(e as Error).message}`;
  }
  if (result !== "ok") {
    problems.push({ ...job, result });
    console.log(`✗ ${job.app} ${job.source}:${job.id} → ${result}`);
  }
});
console.log(`\nchecked ${jobs.length} package ids, ${problems.length} problems`);
const jsonIdx = process.argv.indexOf("--json");
if (jsonIdx > 0) writeFileSync(process.argv[jsonIdx + 1]!, JSON.stringify(problems, null, 2));
