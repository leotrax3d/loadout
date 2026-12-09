"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { CATALOG } from "@/core/catalog";
import { CATEGORY_IDS } from "@/core/catalog-schema";
import { availableSources, itemFromCatalog } from "@/core/selection";
import { useEditor } from "@/lib/store";
import { AppCard } from "./app-card";

export function CatalogBrowser() {
  const t = useTranslations();
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const toggleApp = useEditor((s) => s.toggleApp);
  const [showAll, setShowAll] = useState(false);
  const selected = useMemo(() => new Set(items.map((i) => i.key)), [items]);

  const availability = useMemo(() => {
    const map = new Map<string, boolean>();
    if (!system) return map;
    for (const app of CATALOG.apps) map.set(app.id, availableSources(itemFromCatalog(app.id)!, system).length > 0);
    return map;
  }, [system]);

  if (!system) return null;
  const systemName = t(`systems.${system}.name`);

  return (
    <section aria-labelledby="categories-heading" className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="categories-heading" className="sr-only">
          {t("home.categories")}
        </h2>
        <nav aria-label={t("home.categories")} className="flex flex-wrap gap-2">
          {CATEGORY_IDS.map((c) => (
            <a
              key={c}
              href={`#cat-${c}`}
              className="text-muted-foreground hover:text-foreground hover:bg-accent rounded-full border px-3 py-1 text-xs"
            >
              {t(`categories.${c}`)}
            </a>
          ))}
        </nav>
        <label className="text-muted-foreground flex items-center gap-2 text-xs">
          <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} className="accent-primary" />
          {t("home.showUnavailable")}
        </label>
      </div>
      {CATEGORY_IDS.map((category) => {
        const apps = CATALOG.apps
          .filter((a) => a.categories[0] === category)
          .filter((a) => showAll || availability.get(a.id) || selected.has(a.id))
          .sort((a, b) => Number(b.popular) - Number(a.popular) || a.name.localeCompare(b.name));
        if (apps.length === 0) return null;
        return (
          <div key={category} id={`cat-${category}`} className="scroll-mt-20">
            <h3 className="mb-3 text-base font-semibold">{t(`categories.${category}`)}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {apps.map((app) => (
                <AppCard
                  key={app.id}
                  app={app}
                  checked={selected.has(app.id)}
                  available={availability.get(app.id) ?? false}
                  systemName={systemName}
                  onToggle={() => toggleApp(app.id)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
