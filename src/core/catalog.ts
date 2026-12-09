import catalogJson from "@/generated/catalog.json";
import type { CatalogApp, CategoryId, Template } from "./catalog-schema";

interface GeneratedCatalog {
  apps: CatalogApp[];
  templates: Template[];
  icons: Record<string, { path: string; hex: string }>;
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
