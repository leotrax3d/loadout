import catalogJson from "@/generated/catalog.json";
import type { CatalogApp, CategoryId, Template } from "./catalog-schema";

interface GeneratedCatalog {
  apps: CatalogApp[];
  templates: Template[];
  icons: Record<string, { path: string; hex: string }>;
  appIcons: string[];
}

export const CATALOG = catalogJson as unknown as GeneratedCatalog;

const byId = new Map(CATALOG.apps.map((a) => [a.id, a]));

export function getApp(id: string): CatalogApp | undefined {
  return byId.get(id);
}

export function appsInCategory(category: CategoryId): CatalogApp[] {
  return CATALOG.apps.filter((a) => a.categories.includes(category));
}

export function getIcon(slug: string | undefined) {
  return slug ? CATALOG.icons[slug] : undefined;
}

/** app id → file name in public/icons (SVG preferred over PNG). */
const APP_ICONS = new Map<string, string>();
for (const file of CATALOG.appIcons) {
  const id = file.replace(/\.(svg|png)$/, "");
  if (!APP_ICONS.has(id) || file.endsWith(".svg")) APP_ICONS.set(id, file);
}
/** URL of the bundled app icon, if there is one. */
export function appIconUrl(appId: string | undefined): string | undefined {
  const file = appId ? APP_ICONS.get(appId) : undefined;
  return file ? `/icons/${file}` : undefined;
}
