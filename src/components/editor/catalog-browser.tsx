"use client";

import { useLocale } from "next-intl";
import { useMemo } from "react";
import { CATALOG } from "@/core/catalog";
import { availableSources, itemFromCatalog } from "@/core/selection";
import { useEditor } from "@/lib/store";
import { AppRow, ROW_GRID } from "./app-card";

export function CatalogBrowser({ category }: { category: string }) {
  const locale = useLocale() as "de" | "en";
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const toggleApp = useEditor((s) => s.toggleApp);
  const selected = useMemo(() => new Set(items.map((i) => i.key)), [items]);

  const apps = useMemo(() => {
    if (!system) return [];
    return CATALOG.apps
      .filter((a) => category === "all" || a.categories.includes(category as never))
      .filter((a) => availableSources(itemFromCatalog(a.id)!, system).length > 0)
      .sort((a, b) =>
        category === "all"
          ? Number(b.popular) - Number(a.popular) || a.name.localeCompare(b.name)
          : a.name.localeCompare(b.name),
      );
  }, [system, category]);

  return (
    <div key={`${system}-${category}`} className={ROW_GRID}>
      {apps.map((app, i) => (
        <AppRow
          key={app.id}
          index={i}
          name={app.name}
          appId={app.id}
          description={category === "all" ? undefined : app.description[locale]}
          checked={selected.has(app.id)}
          onToggle={() => toggleApp(app.id)}
        />
      ))}
    </div>
  );
}
