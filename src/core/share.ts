import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import { z } from "zod";
import { isLocale, type Locale } from "@/i18n/config";
import { itemFromCatalog, keyFor, type Packages, type SelectionItem } from "./selection";
import { isSourceId, isSystemId, SOURCE_IDS, type SystemId } from "./systems";
import { APP_ID_PATTERN, isValidName, isValidPackageId, sanitizeName } from "./validate";

/**
 * Shareable state lives in the URL fragment (never sent to the server):
 *   #s=<lz-string(JSON)>
 * Catalog apps are stored by id, other apps with their package ids.
 */
const sharedSchema = z.object({
  v: z.literal(1),
  s: z.string().refine(isSystemId).optional(),
  l: z.string().refine(isLocale).optional(),
  i: z
    .array(
      z.union([
        z.tuple([z.string().regex(APP_ID_PATTERN)]),
        z.tuple([z.string().regex(APP_ID_PATTERN), z.enum(SOURCE_IDS)]),
        z.object({
          n: z.string().max(64),
          p: z.record(z.string(), z.string().max(128)),
          s: z.enum(SOURCE_IDS).optional(),
        }),
      ]),
    )
    .max(300),
});

export interface SharedState {
  system?: SystemId;
  lang?: Locale;
  items: SelectionItem[];
}

export function encodeShare(state: SharedState): string {
  const data = {
    v: 1 as const,
    ...(state.system ? { s: state.system } : {}),
    ...(state.lang ? { l: state.lang } : {}),
    i: state.items.map((item) =>
      item.app
        ? item.source
          ? [item.app, item.source]
          : [item.app]
        : { n: item.name, p: item.packages, ...(item.source ? { s: item.source } : {}) },
    ),
  };
  return compressToEncodedURIComponent(JSON.stringify(data));
}

/** Decodes untrusted share data. Invalid entries are dropped, never trusted. */
export function decodeShare(encoded: string): SharedState | null {
  if (encoded.length > 20000) return null;
  let raw: unknown;
  try {
    const json = decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    raw = JSON.parse(json);
  } catch {
    return null;
  }
  const parsed = sharedSchema.safeParse(raw);
  if (!parsed.success) return null;
  const items: SelectionItem[] = [];
  const seen = new Set<string>();
  for (const entry of parsed.data.i) {
    let item: SelectionItem | null = null;
    if (Array.isArray(entry)) {
      item = itemFromCatalog(entry[0], entry[1]);
    } else {
      const packages: Packages = {};
      for (const [source, id] of Object.entries(entry.p)) {
        if (isSourceId(source) && isValidPackageId(source, id)) packages[source] = id;
      }
      if (Object.keys(packages).length === 0) continue;
      const name = isValidName(entry.n) ? entry.n : sanitizeName(entry.n, Object.values(packages)[0]!.split(/[./:]/).pop() || "Package");
      item = { key: keyFor(undefined, packages), name, packages, ...(entry.s && packages[entry.s] ? { source: entry.s } : {}) };
    }
    if (item && !seen.has(item.key)) {
      seen.add(item.key);
      items.push(item);
    }
  }
  return {
    ...(parsed.data.s ? { system: parsed.data.s as SystemId } : {}),
    ...(parsed.data.l ? { lang: parsed.data.l as Locale } : {}),
    items,
  };
}
