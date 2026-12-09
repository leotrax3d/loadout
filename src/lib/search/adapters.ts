import type { SearchHit } from "@/core/search/types";
import type { SourceId } from "@/core/systems";
import { isValidPackageId, sanitizeName } from "@/core/validate";
import { REPO_URL } from "@/lib/site";

export const USER_AGENT = `Loadout/1.0 (+${REPO_URL})`;
const MAX_HITS = 15;

export interface SearchAdapter {
  source: SourceId;
  search(query: string, signal: AbortSignal): Promise<SearchHit[]>;
}

async function get(url: string, signal: AbortSignal, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    signal,
    headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...init.headers },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res;
}

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : undefined);
/** Upstream descriptions are often Markdown: keep plain text only. */
export const plain = (v: unknown, max = 160) =>
  str(
    typeof v === "string"
      ? v
          .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
          .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
          .replace(/<[^>]+>/g, " ")
          .replace(/[*_`#>|~]+/g, "")
          .replace(/^[\s!\[\]-]+/, "")
      : v,
    max,
  ) || undefined;
const https = (v: unknown) => {
  const s = str(v, 300);
  return s && /^https?:\/\//i.test(s) ? s.replace(/^http:/i, "https:") : undefined;
};

/** Only hits with an ID that passes the allow-list reach the client. */
function hit(source: SourceId, id: unknown, name: unknown, rest: Partial<SearchHit> = {}): SearchHit | null {
  if (!isValidPackageId(source, id)) return null;
  return { source, id, name: sanitizeName(str(name) || id, id), ...rest, description: plain(rest.description) };
}

function clean(hits: (SearchHit | null)[]): SearchHit[] {
  const seen = new Set<string>();
  const out: SearchHit[] = [];
  for (const h of hits) {
    if (!h || seen.has(h.id)) continue;
    seen.add(h.id);
    out.push(h);
    if (out.length >= MAX_HITS) break;
  }
  return out;
}

// ---------------------------------------------------------------- prebuilt indexes

type IndexRow = [id: string, name: string, version: string, description: string, homepage: string];
const indexCache = globalThis as unknown as { __loadoutIndex?: Map<string, { rows: IndexRow[]; at: number }> };
const INDEX_TTL = 6 * 3600 * 1000;

export function indexBaseUrl() {
  return (process.env.LOADOUT_INDEX_URL || `${REPO_URL}/releases/download/search-index`).replace(/\/+$/, "");
}

async function loadIndex(name: string, signal: AbortSignal): Promise<IndexRow[]> {
  indexCache.__loadoutIndex ??= new Map();
  const cached = indexCache.__loadoutIndex.get(name);
  if (cached && Date.now() - cached.at < INDEX_TTL) return cached.rows;
  try {
    const res = await get(`${indexBaseUrl()}/${name}.json`, signal);
    const rows = (await res.json()) as unknown;
    if (!Array.isArray(rows)) throw new Error(`${name} index: not an array`);
    indexCache.__loadoutIndex.set(name, { rows: rows as IndexRow[], at: Date.now() });
    return rows as IndexRow[];
  } catch (e) {
    if (cached) return cached.rows; // stale is better than nothing
    throw e;
  }
}

/** Rank index rows: exact id/name, prefix, substring in id/name, then description. */
export function searchIndex(rows: readonly IndexRow[], query: string, idPart: (id: string) => string = (id) => id) {
  const q = query.toLowerCase();
  const scored: { r: IndexRow; s: number }[] = [];
  for (const r of rows) {
    if (!Array.isArray(r) || typeof r[0] !== "string") continue;
    const id = idPart(r[0]).toLowerCase();
    const name = String(r[1] ?? "").toLowerCase();
    let s = 0;
    if (id === q || name === q) s = 100;
    else if (name.startsWith(q) || id.startsWith(q)) s = 60;
    else if (name.includes(q) || id.includes(q)) s = 40;
    else if (String(r[3] ?? "").toLowerCase().includes(q)) s = 10;
    if (s) scored.push({ r, s: s - Math.min(id.length, 30) / 100 });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, MAX_HITS * 2).map((x) => x.r);
}

function indexAdapter(source: SourceId, file: string, idPart?: (id: string) => string): SearchAdapter {
  return {
    source,
    async search(query, signal) {
      const rows = searchIndex(await loadIndex(file, signal), query, idPart);
      return clean(
        rows.map((r) =>
          hit(source, r[0], r[1], { version: str(r[2], 40), description: str(r[3]), homepage: https(r[4]) }),
        ),
      );
    },
  };
}

// ---------------------------------------------------------------- live APIs

/** Chocolatey community feed, OData v2 (Atom XML only, JSON is refused). */
const choco: SearchAdapter = {
  source: "choco",
  async search(query, signal) {
    const term = query.replace(/'/g, "''");
    const url =
      "https://community.chocolatey.org/api/v2/Search()?$filter=IsLatestVersion&$top=20" +
      `&searchTerm=${encodeURIComponent(`'${term}'`)}&targetFramework=%27%27&includePrerelease=false`;
    const xml = await (await get(url, signal, { headers: { Accept: "application/atom+xml" } })).text();
    return clean(parseChocoFeed(xml).map((e) => hit("choco", e.id, e.title || e.id, e)));
  },
};

function xmlText(s: string | undefined) {
  if (!s) return undefined;
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

export function parseChocoFeed(xml: string) {
  const entries = xml.split("<entry>").slice(1);
  return entries.map((e) => {
    const prop = (n: string) => xmlText(e.match(new RegExp(`<d:${n}(?:\\s[^>]*)?>([\\s\\S]*?)</d:${n}>`))?.[1]);
    return {
      // The package id is the Atom entry title; d:Title is the display name.
      id: xmlText(e.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1])?.trim() ?? "",
      title: prop("Title"),
      version: str(prop("Version"), 40),
      description: str(prop("Summary")) || str(prop("Description")),
      homepage: https(prop("ProjectUrl")),
    };
  });
}

/**
 * Repology: one search for apt (Debian 13 / Ubuntu 24.04) and dnf (Fedora).
 * Repology asks for at most one request per second; requests are serialized
 * per instance and results are cached by the caller.
 */
let repologyQueue: Promise<unknown> = Promise.resolve();
function repologyFetch(url: string, signal: AbortSignal) {
  const run = repologyQueue.then(async () => {
    const res = await get(url, signal);
    const data = await res.json();
    await new Promise((r) => setTimeout(r, 1000));
    return data;
  });
  repologyQueue = run.catch(() => undefined);
  return run as Promise<Record<string, RepologyPackage[]>>;
}

interface RepologyPackage {
  repo: string;
  srcname?: string;
  binname?: string;
  binnames?: string[];
  visiblename?: string;
  version?: string;
  summary?: string;
}

function repologyAdapter(source: "apt" | "dnf", repos: string[]): SearchAdapter {
  return {
    source,
    async search(query, signal) {
      const name = query.toLowerCase().replace(/[^a-z0-9+._-]/g, "");
      if (name.length < 2) return [];
      const data = await repologyFetch(
        `https://repology.org/api/v1/projects/?search=${encodeURIComponent(name)}&inrepo=${repos[0]}`,
        signal,
      );
      const hits: (SearchHit | null)[] = [];
      for (const [project, pkgs] of Object.entries(data)) {
        const p = repos.map((r) => pkgs.find((x) => x.repo === r)).find(Boolean);
        if (!p) continue;
        const summary = pkgs.find((x) => x.summary)?.summary;
        const id = p.binname ?? p.binnames?.[0] ?? p.srcname ?? p.visiblename;
        hits.push(hit(source, id, p.visiblename ?? id, { version: str(p.version, 40), description: str(summary), project }));
      }
      return clean(
        hits.sort((a, b) => (a && b ? rankName(a.id, name) - rankName(b.id, name) : 0)),
      );
    },
  };
}

function rankName(id: string, q: string) {
  return id === q ? 0 : id.startsWith(q) ? 1 : 2;
}

/** Official Arch repositories. */
const pacman: SearchAdapter = {
  source: "pacman",
  async search(query, signal) {
    const res = await get(`https://archlinux.org/packages/search/json/?q=${encodeURIComponent(query)}`, signal);
    const data = (await res.json()) as { results?: Record<string, unknown>[] };
    const rows = (data.results ?? []).filter((r) => r.arch === "x86_64" || r.arch === "any");
    rows.sort((a, b) => rankName(String(a.pkgname), query.toLowerCase()) - rankName(String(b.pkgname), query.toLowerCase()));
    return clean(
      rows.map((r) =>
        hit("pacman", r.pkgname, r.pkgname, { version: str(r.pkgver, 40), description: str(r.pkgdesc), homepage: https(r.url) }),
      ),
    );
  },
};

/** AUR RPC v5. */
const aur: SearchAdapter = {
  source: "aur",
  async search(query, signal) {
    const res = await get(`https://aur.archlinux.org/rpc/v5/search/${encodeURIComponent(query)}?by=name-desc`, signal);
    const data = (await res.json()) as { results?: Record<string, unknown>[] };
    const rows = (data.results ?? []).sort(
      (a, b) =>
        rankName(String(a.Name), query.toLowerCase()) - rankName(String(b.Name), query.toLowerCase()) ||
        Number(b.Popularity ?? 0) - Number(a.Popularity ?? 0),
    );
    return clean(
      rows.map((r) =>
        hit("aur", r.Name, r.Name, { version: str(r.Version, 40), description: str(r.Description), homepage: https(r.URL) }),
      ),
    );
  },
};

/** Flathub search (POST since API v2). */
const flatpak: SearchAdapter = {
  source: "flatpak",
  async search(query, signal) {
    const res = await get("https://flathub.org/api/v2/search", signal, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const data = (await res.json()) as { hits?: Record<string, unknown>[] };
    return clean(
      (data.hits ?? []).map((r) =>
        hit("flatpak", r.app_id, r.name, { description: str(r.summary) }),
      ),
    );
  },
};

/** Snap Store. Classic snaps get the ":classic" suffix the generators understand. */
const snap: SearchAdapter = {
  source: "snap",
  async search(query, signal) {
    const res = await get(
      `https://api.snapcraft.io/v2/snaps/find?q=${encodeURIComponent(query)}&fields=title,summary,version,confinement,website`,
      signal,
      { headers: { "Snap-Device-Series": "16" } },
    );
    const data = (await res.json()) as {
      results?: { name?: string; revision?: { confinement?: string; version?: string }; snap?: Record<string, unknown> }[];
    };
    return clean(
      (data.results ?? []).map((r) =>
        hit("snap", r.revision?.confinement === "classic" ? `${r.name}:classic` : r.name, r.snap?.title ?? r.name, {
          version: str(r.revision?.version, 40),
          description: str(r.snap?.summary),
          homepage: https(r.snap?.website),
        }),
      ),
    );
  },
};

export const ADAPTERS: Record<SourceId, SearchAdapter> = {
  winget: indexAdapter("winget", "winget"),
  choco,
  scoop: indexAdapter("scoop", "scoop", (id) => id.slice(id.indexOf("/") + 1)),
  apt: repologyAdapter("apt", ["debian_13", "ubuntu_24_04"]),
  dnf: repologyAdapter("dnf", ["fedora_44"]),
  pacman,
  aur,
  flatpak,
  snap,
  brew: indexAdapter("brew", "brew"),
};
