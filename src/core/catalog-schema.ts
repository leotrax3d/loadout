import { z } from "zod";
import { SOURCE_IDS, SYSTEM_IDS, type SourceId } from "./systems";
import { APP_ID_PATTERN, isValidName, isValidPackageId } from "./validate";

export const CATEGORY_IDS = [
  "browsers",
  "communication",
  "media",
  "office",
  "graphics",
  "development",
  "gaming",
  "utilities",
  "security",
  "system",
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

const localized = z.object({ de: z.string().min(3).max(140), en: z.string().min(3).max(140) });

const packagesSchema = z
  .object(Object.fromEntries(SOURCE_IDS.map((s) => [s, z.string().optional()])) as Record<
    SourceId,
    z.ZodOptional<z.ZodString>
  >)
  .strict()
  .superRefine((pkgs, ctx) => {
    for (const [source, id] of Object.entries(pkgs)) {
      if (id !== undefined && !isValidPackageId(source as SourceId, id)) {
        ctx.addIssue({ code: "custom", path: [source], message: `invalid ${source} id: ${id}` });
      }
    }
    if (Object.keys(pkgs).length === 0) ctx.addIssue({ code: "custom", message: "no packages" });
  });

export const catalogAppSchema = z
  .object({
    id: z.string().regex(APP_ID_PATTERN),
    name: z.string().refine(isValidName, "invalid display name"),
    description: localized,
    categories: z.array(z.enum(CATEGORY_IDS)).min(1),
    homepage: z.url({ protocol: /^https$/ }),
    /** Simple Icons slug (https://simpleicons.org) or omitted for a generic icon. */
    icon: z
      .string()
      .regex(/^[a-z0-9]+$/)
      .optional(),
    tags: z.array(z.string().regex(/^[a-z0-9-]+$/)).default([]),
    popular: z.boolean().default(false),
    requiresReboot: z.boolean().default(false),
    requiresAdmin: z.boolean().default(true),
    packages: packagesSchema,
    /** Recommended source per system, overriding the default priority. */
    recommended: z.partialRecord(z.enum(SYSTEM_IDS), z.enum(SOURCE_IDS)).default({}),
    /** Free-form notes for maintainers (not shown in UI). */
    notes: z.string().optional(),
  })
  .strict()
  .superRefine((app, ctx) => {
    for (const [system, source] of Object.entries(app.recommended)) {
      if (!app.packages[source as SourceId]) {
        ctx.addIssue({
          code: "custom",
          path: ["recommended", system],
          message: `recommended source ${source} has no package id`,
        });
      }
    }
  });

export type CatalogApp = z.infer<typeof catalogAppSchema>;

export const templateSchema = z
  .object({
    id: z.string().regex(APP_ID_PATTERN),
    icon: z.string().regex(/^[a-z0-9-]+$/),
    name: localized,
    description: localized,
    apps: z.array(z.string().regex(APP_ID_PATTERN)).min(1),
  })
  .strict();

export type Template = z.infer<typeof templateSchema>;

export interface Catalog {
  apps: CatalogApp[];
  templates: Template[];
}

export function validateCatalog(input: { apps: unknown[]; templates: unknown[] }): Catalog {
  const apps = input.apps.map((a, i) => {
    const r = catalogAppSchema.safeParse(a);
    if (!r.success) throw new Error(`catalog app #${i} (${(a as { id?: string })?.id}): ${z.prettifyError(r.error)}`);
    return r.data;
  });
  const ids = new Set<string>();
  for (const app of apps) {
    if (ids.has(app.id)) throw new Error(`duplicate app id ${app.id}`);
    ids.add(app.id);
  }
  const templates = input.templates.map((t, i) => {
    const r = templateSchema.safeParse(t);
    if (!r.success) throw new Error(`template #${i}: ${z.prettifyError(r.error)}`);
    for (const id of r.data.apps) if (!ids.has(id)) throw new Error(`template ${r.data.id}: unknown app ${id}`);
    return r.data;
  });
  apps.sort((a, b) => a.name.localeCompare(b.name, "en"));
  return { apps, templates };
}
