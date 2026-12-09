import { getApp } from "./catalog";
import type { ConfigItem, LoadoutConfig } from "./config";
import { normalizeConfig } from "./config";
import { SOURCE_IDS, SYSTEMS, sourcesFor, type SourceId, type SystemId } from "./systems";
import { isValidName, isValidPackageId } from "./validate";
import type { Locale } from "@/i18n/config";

export type Packages = Partial<Record<SourceId, string>>;

/** One selected app, independent of the target system. */
export interface SelectionItem {
  /** Stable key: catalog id or "<source>:<pkg>" of the first known package. */
  key: string;
  /** Catalog app id, if the app comes from the curated catalog. */
  app?: string;
  name: string;
  /** All known package ids, across all systems. */
  packages: Packages;
  /** Source the user picked explicitly (kept across system switches). */
  source?: SourceId;
}

export function keyFor(app: string | undefined, packages: Packages): string {
  if (app) return app;
  const first = SOURCE_IDS.find((s) => packages[s]);
  return first ? `${first}:${packages[first]}` : "unknown";
}

export function itemFromCatalog(appId: string, source?: SourceId): SelectionItem | null {
  const app = getApp(appId);
  if (!app) return null;
  return { key: app.id, app: app.id, name: app.name, packages: { ...app.packages }, ...(source ? { source } : {}) };
}

/** Sources of this item that can be used on the system, in priority order. */
export function availableSources(item: SelectionItem, system: SystemId): SourceId[] {
  return sourcesFor(system).filter((s) => item.packages[s] && isValidPackageId(s, item.packages[s]));
}

/**
 * Picks the source for an item: explicit user choice → catalog recommendation
 * for the system → first source in the system's priority list. Extra sources
 * (e.g. Snap on Arch) are only used when explicitly chosen.
 */
export function resolveSource(item: SelectionItem, system: SystemId): SourceId | null {
  const available = availableSources(item, system);
  if (item.source && available.includes(item.source)) return item.source;
  const recommended = item.app ? getApp(item.app)?.recommended?.[system] : undefined;
  if (recommended && available.includes(recommended)) return recommended;
  const defaults = SYSTEMS[system].sources;
  return available.find((s) => defaults.includes(s)) ?? null;
}

export interface BuildResult {
  config: LoadoutConfig | null;
  unavailable: SelectionItem[];
}

export function buildConfig(items: SelectionItem[], system: SystemId, lang: Locale): BuildResult {
  const unavailable: SelectionItem[] = [];
  const configItems: ConfigItem[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const source = resolveSource(item, system);
    const pkg = source ? item.packages[source] : undefined;
    if (!source || !pkg) {
      unavailable.push(item);
      continue;
    }
    const dedupe = `${source}:${pkg.toLowerCase()}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    const reboot = item.app ? getApp(item.app)?.requiresReboot : false;
    configItems.push({
      source,
      pkg,
      name: isValidName(item.name) ? item.name : pkg.replace(/[^A-Za-z0-9 .+_-]/g, " ").trim() || "Package",
      ...(item.app ? { app: item.app } : {}),
      ...(reboot ? { reboot: true } : {}),
    });
  }
  if (configItems.length === 0) return { config: null, unavailable };
  return { config: normalizeConfig({ v: 1, system, lang, items: configItems }), unavailable };
}

/** Turns a stored config back into an editable selection. */
export function selectionFromConfig(config: LoadoutConfig): SelectionItem[] {
  return config.items.map((item) => {
    const fromCatalog = item.app ? itemFromCatalog(item.app, item.source) : null;
    if (fromCatalog) return fromCatalog;
    const packages: Packages = { [item.source]: item.pkg };
    return { key: keyFor(undefined, packages), name: item.name, packages, source: item.source };
  });
}
