import type { CatalogApp } from "../catalog-schema";
import { SOURCE_IDS, type SourceId } from "../systems";
import type { MergedHit, SearchHit } from "./types";

/** Lowercase, strip accents and everything but a-z0-9. */
export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]/g, "");
}

/** Registrable-ish domain of a homepage ("https://www.gimp.org/x" -> "gimp.org"). Code hosts are ignored. */
export function homepageDomain(url: string | undefined): string | undefined {
  if (!url) return undefined;
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return undefined;
  }
  host = host.replace(/^www\./, "");
  if (!host) return undefined;
  // A shared hosting domain says nothing about the project itself.
  const shared = ["github.com", "gitlab.com", "sourceforge.net", "codeberg.org", "bitbucket.org", "github.io", "gnome.org", "kde.org", "freedesktop.org", "microsoft.com", "google.com", "apache.org"];
  if (shared.some((d) => host === d || host.endsWith(`.${d}`))) {
    // github.io pages are per project: keep the full host.
    return host.endsWith(".github.io") ? host : undefined;
  }
  return host;
}

/** Find the catalog app that maps this exact package. */
function catalogIndex(apps: readonly CatalogApp[]): Map<string, CatalogApp> {
  const m = new Map<string, CatalogApp>();
  for (const app of apps) {
    for (const s of SOURCE_IDS) {
      const pkg = app.packages[s];
      if (pkg) m.set(`${s}:${pkg.replace(/:classic$/, "").toLowerCase()}`, app);
    }
  }
  return m;
}

interface Group {
  hits: SearchHit[];
  app?: CatalogApp;
  project?: string;
  domain?: string;
  name: string;
}

function hasSource(g: Group, s: SourceId) {
  return g.hits.some((h) => h.source === s);
}

/**
 * Merge hits from several sources into one entry per app.
 * Merge keys, strongest first: catalog mapping, Repology project, homepage
 * domain, normalized name. A group never takes two hits from the same source
 * and never mixes two different catalog apps or Repology projects: when in
 * doubt, hits stay separate.
 */
export function mergeHits(hits: readonly SearchHit[], apps: readonly CatalogApp[], query = ""): MergedHit[] {
  const byPkg = catalogIndex(apps);
  const groups: Group[] = [];

  const compatible = (g: Group, h: SearchHit, app?: CatalogApp) =>
    !hasSource(g, h.source) &&
    !(g.app && app && g.app.id !== app.id) &&
    !(g.project && h.project && g.project !== h.project);

  // 1. Catalog mapping first so that curated apps collect their packages.
  const ordered = [...hits].sort((a, b) => {
    const ca = byPkg.has(`${a.source}:${a.id.toLowerCase()}`) ? 0 : 1;
    const cb = byPkg.has(`${b.source}:${b.id.toLowerCase()}`) ? 0 : 1;
    return ca - cb;
  });

  for (const h of ordered) {
    const app = byPkg.get(`${h.source}:${h.id.toLowerCase()}`);
    const domain = homepageDomain(h.homepage ?? app?.homepage);
    const name = normalizeName(app?.name ?? h.name);
    let target: Group | undefined;
    if (app) target = groups.find((g) => g.app?.id === app.id && compatible(g, h, app));
    if (!target && h.project) target = groups.find((g) => g.project === h.project && compatible(g, h, app));
    if (!target && domain) target = groups.find((g) => g.domain === domain && g.name === name && compatible(g, h, app));
    // Same name only when the homepages do not contradict each other.
    if (!target && name)
      target = groups.find(
        (g) => g.name === name && compatible(g, h, app) && (!g.domain || !domain || g.domain === domain),
      );
    if (!target) {
      target = { hits: [], app, project: h.project, domain, name };
      groups.push(target);
    }
    target.hits.push(h);
    target.app ??= app;
    target.project ??= h.project;
    target.domain ??= domain;
  }

  const q = normalizeName(query);
  const merged = groups.map((g): MergedHit => {
    const first = g.hits[0];
    const packages: MergedHit["packages"] = {};
    for (const h of g.hits) packages[h.source] = h.id;
    return {
      name: g.app?.name ?? first.name,
      app: g.app?.id,
      packages,
      sources: g.hits,
      description: g.hits.find((h) => h.description)?.description,
      homepage: g.app?.homepage ?? g.hits.find((h) => h.homepage)?.homepage,
      version: g.hits.find((h) => h.version)?.version,
    };
  });

  const score = (m: MergedHit) => {
    const n = normalizeName(m.name);
    let s = 0;
    if (m.app) s += 4;
    if (q && n === q) s += 8;
    else if (q && n.startsWith(q)) s += 3;
    else if (q && n.includes(q)) s += 1;
    return s + Math.min(Object.keys(m.packages).length, 4);
  };
  return merged
    .map((m, i) => ({ m, i, s: score(m) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.m);
}
