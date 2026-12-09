import { CATALOG, getApp } from "./catalog";
import { itemFromCatalog, keyFor, type SelectionItem } from "./selection";
import { decodeShare } from "./share";
import { SHORT_ID_PATTERN } from "./shortid";
import { SYSTEMS, type SourceId, type SystemId } from "./systems";
import { isValidPackageId } from "./validate";

/**
 * Turns pasted text into a selection. Understands
 *  - Loadout links and commands (short link, share link, `irm … | iex`, `curl … | bash`)
 *  - package lists exported from a running system:
 *    winget export (JSON), scoop export (JSON), choco list / packages.config,
 *    apt-mark showmanual, apt list --installed, dnf repoquery --userinstalled,
 *    pacman -Qqe / -Qe, flatpak list, snap list, brew leaves.
 * Everything is untrusted: ids are checked against the same allow-lists as the generators.
 */
export type ImportResult =
  | { kind: "empty" }
  | { kind: "short"; id: string }
  | { kind: "share"; system?: SystemId; items: SelectionItem[] }
  | {
      kind: "list";
      /** System implied by the format, or inferred from catalog matches. */
      system: SystemId | null;
      /** Apps found in the catalog. */
      matched: SelectionItem[];
      /** Valid packages that are not in the catalog (often libraries). */
      other: SelectionItem[];
    };

const MAX_INPUT = 200_000;
const MAX_ITEMS = 300;

type Token = { source: SourceId; id: string };

// ---------- catalog reverse index ----------

let index: Map<string, string> | null = null;
function catalogIndex() {
  if (index) return index;
  index = new Map();
  for (const app of CATALOG.apps) {
    for (const [source, pkg] of Object.entries(app.packages)) {
      if (!pkg) continue;
      const bare = source === "snap" ? pkg.replace(/:classic$/, "") : pkg;
      index.set(`${source}:${bare.toLowerCase()}`, app.id);
      if (source === "scoop") index.set(`scoop:${bare.split("/").pop()!.toLowerCase()}`, app.id);
    }
  }
  return index;
}

/** Sources that are looked up for a token of the given source (pacman lists also contain AUR packages). */
const LOOKUP: Partial<Record<SourceId, SourceId[]>> = { pacman: ["pacman", "aur"], aur: ["aur", "pacman"] };

function catalogMatch(token: Token): string | undefined {
  const idx = catalogIndex();
  for (const s of LOOKUP[token.source] ?? [token.source]) {
    const hit = idx.get(`${s}:${token.id.toLowerCase()}`);
    if (hit) return hit;
  }
  return undefined;
}

// ---------- links ----------

function parseLink(text: string): ImportResult | null {
  const url = text.match(/https?:\/\/[^\s'"|;]+/)?.[0];
  if (!url) return null;
  const hash = url.indexOf("#s=");
  if (hash >= 0) {
    const state = decodeShare(url.slice(hash + 3));
    return state ? { kind: "share", system: state.system, items: state.items } : null;
  }
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return null;
  }
  const id = path.match(/^\/(?:l\/)?([0-9A-Za-z]{8,12})(?:\.ps1|\.sh)?\/?$/)?.[1];
  return id && SHORT_ID_PATTERN.test(id) ? { kind: "short", id } : null;
}

// ---------- structured formats ----------

function fromJson(text: string): { system: SystemId; tokens: Token[] } | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const obj = data as Record<string, unknown>;
  // winget export -o file.json
  if (Array.isArray(obj.Sources)) {
    const tokens: Token[] = [];
    for (const src of obj.Sources as { Packages?: { PackageIdentifier?: unknown }[] }[]) {
      for (const p of src?.Packages ?? []) {
        if (typeof p?.PackageIdentifier === "string") tokens.push({ source: "winget", id: p.PackageIdentifier });
      }
    }
    return { system: "windows", tokens };
  }
  // scoop export
  if (Array.isArray(obj.apps)) {
    const tokens: Token[] = [];
    for (const a of obj.apps as { Name?: unknown; Source?: unknown }[]) {
      if (typeof a?.Name !== "string") continue;
      const bucket = typeof a.Source === "string" ? a.Source.toLowerCase() : "main";
      tokens.push({ source: "scoop", id: `${bucket}/${a.Name}` });
    }
    return { system: "windows", tokens };
  }
  return null;
}

function fromChocoConfig(text: string): Token[] | null {
  if (!/<packages[\s>]/.test(text)) return null;
  return [...text.matchAll(/<package\s[^>]*\bid="([^"]+)"/g)].map((m) => ({ source: "choco" as const, id: m[1] }));
}

// ---------- line based formats ----------

const FLATPAK_RE = /^[a-z][a-z0-9-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_.-]+$/;
const DNF_NEVRA_RE = /^(.+?)-(?:\d+:)?[^-]+-[^-]+\.(?:fc|el)\d+[^\s]*$/;

function lineFormat(lines: string[]): { source: SourceId | null; system: SystemId | null; first: number } {
  const head = lines[0] ?? "";
  if (lines.some((l) => /^Chocolatey v\d/i.test(l)) || lines.some((l) => /^\d+ packages installed\.?$/i.test(l)))
    return { source: "choco", system: "windows", first: 0 };
  if (/^Name\s+Version\s+Rev\s+Tracking/i.test(head)) return { source: "snap", system: null, first: 1 };
  if (lines.some((l) => /\[installed/.test(l))) return { source: "apt", system: "debian", first: 0 };
  if (lines.some((l) => DNF_NEVRA_RE.test(l))) return { source: "dnf", system: "fedora", first: 0 };
  // pacman -Qe: "name 1.2.3-1"
  if (lines.length > 0 && lines.every((l) => /^\S+ \S*\d\S*-\d+(\.\d+)?$/.test(l)))
    return { source: "pacman", system: "arch", first: 0 };
  return { source: null, system: null, first: 0 };
}

function tokenOf(line: string, source: SourceId | null): { token: string; source: SourceId | null } | null {
  if (!line || /^(#|Listing|Name\b|Application ID|Chocolatey v|\d+ packages)/i.test(line)) return null;
  const cols = line.split(/\t|\s{2,}|\s/).filter(Boolean);
  // flatpak list (any columns): take the application id column
  const flat = cols.find((c) => FLATPAK_RE.test(c));
  if (flat && source !== "dnf" && source !== "apt") return { token: flat, source: "flatpak" };
  let token = cols[0];
  if (!token) return null;
  if (source === "apt") token = token.split("/")[0];
  if (source === "dnf") token = token.match(DNF_NEVRA_RE)?.[1] ?? token;
  return { token, source };
}

const NATIVE: SourceId[] = ["apt", "dnf", "pacman"];
const NATIVE_SYSTEM: Record<string, SystemId> = { apt: "debian", dnf: "fedora", pacman: "arch" };

function nativeSource(system: SystemId | null): SourceId | null {
  if (!system) return null;
  return SYSTEMS[system].sources[0];
}

/** Plain name lists do not say where they come from: pick the source with the most catalog hits. */
function guessSource(names: string[], hint: SystemId | null): SourceId | null {
  if (hint && hint !== "windows") return nativeSource(hint);
  if (hint === "windows") return null;
  let best: SourceId | null = null;
  let bestScore = 0;
  for (const s of NATIVE) {
    const score = names.filter((n) => catalogMatch({ source: s, id: n })).length;
    if (score > bestScore) [best, bestScore] = [s, score];
  }
  return best;
}

function fromLines(text: string, hint: SystemId | null): { system: SystemId | null; tokens: Token[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const format = lineFormat(lines);
  const raw = lines.slice(format.first).map((l) => tokenOf(l, format.source)).filter((t) => t !== null);

  let system = format.system;
  let plainSource = format.source;
  const unresolved = raw.filter((r) => !r.source).map((r) => r.token);
  if (!plainSource && unresolved.length) {
    if (hint === "windows") {
      plainSource = null; // decided per token below
    } else {
      plainSource = guessSource(unresolved, hint);
      if (plainSource && !system) system = NATIVE_SYSTEM[plainSource] ?? hint;
    }
  }
  const tokens: Token[] = [];
  for (const r of raw) {
    let source = r.source ?? plainSource;
    if (!source && hint === "windows") source = /^[A-Za-z0-9][\w+-]*(\.[\w+-]+)+$/.test(r.token) && /[A-Z]/.test(r.token) ? "winget" : "choco";
    if (source) tokens.push({ source, id: r.token });
  }
  if (!system && tokens.some((t) => t.source === "winget" || t.source === "choco")) system = "windows";
  return { system: system ?? hint, tokens };
}

// ---------- entry point ----------

export function parseImport(input: string, hint: SystemId | null = null): ImportResult {
  const text = input.slice(0, MAX_INPUT).replace(/^﻿/, "").trim();
  if (!text) return { kind: "empty" };

  const link = parseLink(text);
  if (link) return link;

  const json = fromJson(text);
  const choco = json ? null : fromChocoConfig(text);
  const { system, tokens } = json ?? (choco ? { system: "windows" as const, tokens: choco } : fromLines(text, hint));

  const matched: SelectionItem[] = [];
  const other: SelectionItem[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    if (matched.length + other.length >= MAX_ITEMS) break;
    const appId = catalogMatch(token);
    const keepSource = appId && getApp(appId)?.packages[token.source] ? token.source : undefined;
    const item = appId ? itemFromCatalog(appId, keepSource) : null;
    if (item) {
      if (seen.has(item.key)) continue;
      seen.add(item.key);
      matched.push(item);
      continue;
    }
    if (!isValidPackageId(token.source, token.id)) continue;
    const packages = { [token.source]: token.id };
    const key = keyFor(undefined, packages);
    if (seen.has(key)) continue;
    seen.add(key);
    other.push({ key, name: token.id.split("/").pop()!, packages, source: token.source });
  }
  return { kind: "list", system, matched, other };
}
