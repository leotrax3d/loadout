"use client";

import { BriefcaseIcon, CodeIcon, Gamepad2Icon, PaletteIcon, PlusIcon, SparklesIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CATALOG } from "@/core/catalog";
import { CATEGORY_IDS } from "@/core/catalog-schema";
import { availableSources, itemFromCatalog } from "@/core/selection";
import { useEditor } from "@/lib/store";
import { cn } from "@/lib/utils";

const TEMPLATE_ICONS: Record<string, typeof SparklesIcon> = {
  sparkles: SparklesIcon,
  "gamepad-2": Gamepad2Icon,
  briefcase: BriefcaseIcon,
  code: CodeIcon,
  palette: PaletteIcon,
};
const TEMPLATE_ORDER = ["essentials", "gaming", "office", "developer", "creative"];

/** Apps of the catalog that exist on the chosen system, per category. */
export function useCategoryCounts() {
  const system = useEditor((s) => s.system);
  return useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    if (!system) return counts;
    for (const app of CATALOG.apps) {
      if (availableSources(itemFromCatalog(app.id)!, system).length === 0) continue;
      counts.all++;
      for (const c of app.categories) counts[c] = (counts[c] ?? 0) + 1;
    }
    return counts;
  }, [system]);
}

export function useTemplates() {
  const t = useTranslations("home");
  const locale = useLocale() as "de" | "en";
  const addTemplate = useEditor((s) => s.addTemplate);
  const templates = [...CATALOG.templates].sort(
    (a, b) => TEMPLATE_ORDER.indexOf(a.id) - TEMPLATE_ORDER.indexOf(b.id),
  );
  return templates.map((tpl) => ({
    id: tpl.id,
    name: tpl.name[locale],
    description: tpl.description[locale],
    Icon: TEMPLATE_ICONS[tpl.icon] ?? SparklesIcon,
    add: () => {
      const count = addTemplate(tpl.id);
      toast.success(`${tpl.name[locale]}: ${t("templateAdded", { count })}`);
    },
  }));
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <h2 className="text-muted-foreground mb-1 px-2.5 text-xs font-medium">{children}</h2>;
}

/** Desktop sidebar: categories with counts, then templates. */
export function CatalogNav({ category, onCategory }: { category: string; onCategory: (c: string) => void }) {
  const t = useTranslations();
  const counts = useCategoryCounts();
  const templates = useTemplates();

  return (
    <aside className="hidden lg:block">
      <div className="sticky top-24 space-y-6">
        <nav aria-label={t("home.categories")}>
          <GroupLabel>{t("home.categories")}</GroupLabel>
          <ul className="space-y-0.5">
            {["all", ...CATEGORY_IDS]
              .filter((c) => counts[c])
              .map((c) => (
                <li key={c}>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-current={c === category ? "page" : undefined}
                    onClick={() => onCategory(c)}
                    className={cn(
                      "text-muted-foreground w-full justify-between font-normal",
                      c === category && "bg-accent text-accent-foreground font-medium",
                    )}
                  >
                    <span className="truncate">{c === "all" ? t("home.all") : t(`categories.${c}`)}</span>
                    <span className="text-muted-foreground text-xs tabular-nums">{counts[c]}</span>
                  </Button>
                </li>
              ))}
          </ul>
        </nav>
        <section>
          <GroupLabel>{t("home.templates")}</GroupLabel>
          <ul className="space-y-0.5">
            {templates.map(({ id, name, description, Icon, add }) => (
              <li key={id}>
                <Button
                  variant="ghost"
                  size="sm"
                  title={description}
                  onClick={add}
                  className="group text-muted-foreground w-full justify-start font-normal"
                >
                  <Icon aria-hidden />
                  <span className="flex-1 truncate text-left">{name}</span>
                  <PlusIcon aria-hidden className="opacity-0 transition-opacity group-hover:opacity-100" />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  );
}
