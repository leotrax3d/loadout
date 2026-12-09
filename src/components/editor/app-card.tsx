"use client";

import { useLocale, useTranslations } from "next-intl";
import { Checkbox } from "@/components/ui/checkbox";
import type { CatalogApp } from "@/core/catalog-schema";
import { cn } from "@/lib/utils";
import { AppIcon } from "./app-icon";

export function AppCard({
  app,
  checked,
  available,
  systemName,
  onToggle,
}: {
  app: CatalogApp;
  checked: boolean;
  available: boolean;
  systemName: string;
  onToggle: () => void;
}) {
  const locale = useLocale() as "de" | "en";
  const t = useTranslations("home");
  const id = `app-${app.id}`;
  return (
    <label
      htmlFor={id}
      className={cn(
        "group bg-card flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
        "hover:bg-accent has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
        checked && "border-primary bg-accent/60",
        !available && "opacity-60",
      )}
    >
      <AppIcon icon={app.icon} name={app.name} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{app.name}</span>
        <span className="text-muted-foreground line-clamp-2 text-xs leading-snug">
          {available ? app.description[locale] : t("notOnSystem", { system: systemName })}
        </span>
      </span>
      <Checkbox id={id} checked={checked} onCheckedChange={onToggle} className="mt-1" aria-describedby={`${id}-desc`} />
      <span id={`${id}-desc`} className="sr-only">
        {app.description[locale]}
      </span>
    </label>
  );
}
