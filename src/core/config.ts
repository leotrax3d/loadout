import { z } from "zod";
import { locales } from "@/i18n/config";
import { SOURCE_IDS, SYSTEM_IDS, sourcesFor, type SourceId, type SystemId } from "./systems";
import { APP_ID_PATTERN, isValidName, isValidPackageId } from "./validate";

export const GENERATOR_VERSION = "1.0.0";
export const MAX_ITEMS = 200;

export const configItemSchema = z
  .object({
    source: z.enum(SOURCE_IDS),
    pkg: z.string().max(128),
    name: z.string().refine(isValidName, "invalid name"),
    app: z.string().regex(APP_ID_PATTERN).optional(),
    reboot: z.boolean().optional(),
  })
  .strict()
  .refine((item) => isValidPackageId(item.source, item.pkg), {
    message: "invalid package id for source",
    path: ["pkg"],
  });

/** A loadout: what gets installed where. This (not the script) is what we store and share. */
export const loadoutConfigSchema = z
  .object({
    v: z.literal(1),
    system: z.enum(SYSTEM_IDS),
    lang: z.enum(locales),
    items: z.array(configItemSchema).min(1).max(MAX_ITEMS),
  })
  .strict()
  .superRefine((config, ctx) => {
    const allowed = sourcesFor(config.system);
    const seen = new Set<string>();
    config.items.forEach((item, i) => {
      if (!allowed.includes(item.source)) {
        ctx.addIssue({ code: "custom", path: ["items", i, "source"], message: `${item.source} not available on ${config.system}` });
      }
      const key = `${item.source}:${item.pkg.toLowerCase()}`;
      if (seen.has(key)) ctx.addIssue({ code: "custom", path: ["items", i], message: `duplicate ${key}` });
      seen.add(key);
    });
  });

export type LoadoutConfig = z.infer<typeof loadoutConfigSchema>;
export type ConfigItem = z.infer<typeof configItemSchema>;

/**
 * Canonical form: items sorted by source priority of the target system, then by
 * name and package id; optional fields dropped when false. Equal selections give
 * byte-identical JSON and therefore the same short id.
 */
export function normalizeConfig(config: LoadoutConfig): LoadoutConfig {
  const order = sourcesFor(config.system);
  const items = config.items
    .map((item): ConfigItem => {
      const out: ConfigItem = { source: item.source, pkg: item.pkg, name: item.name.normalize("NFC").trim() };
      if (item.app) out.app = item.app;
      if (item.reboot) out.reboot = true;
      return out;
    })
    .sort(
      (a, b) =>
        order.indexOf(a.source) - order.indexOf(b.source) ||
        a.name.localeCompare(b.name, "en") ||
        a.pkg.localeCompare(b.pkg, "en"),
    );
  return { v: 1, system: config.system, lang: config.lang, items };
}

/** Stable JSON serialization with a fixed key order. */
export function canonicalJson(config: LoadoutConfig): string {
  const n = normalizeConfig(config);
  return JSON.stringify({
    v: n.v,
    system: n.system,
    lang: n.lang,
    items: n.items.map((i) => ({
      source: i.source,
      pkg: i.pkg,
      name: i.name,
      ...(i.app ? { app: i.app } : {}),
      ...(i.reboot ? { reboot: true } : {}),
    })),
  });
}

export function parseConfig(input: unknown): LoadoutConfig {
  return normalizeConfig(loadoutConfigSchema.parse(input));
}

export function safeParseConfig(input: unknown): LoadoutConfig | null {
  const r = loadoutConfigSchema.safeParse(input);
  return r.success ? normalizeConfig(r.data) : null;
}

export function usedSources(config: LoadoutConfig): SourceId[] {
  return [...new Set(config.items.map((i) => i.source))];
}

export type { SystemId };
