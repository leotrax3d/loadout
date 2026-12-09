"use client";

import { BriefcaseIcon, CodeIcon, Gamepad2Icon, PaletteIcon, PlusIcon, SparklesIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CATALOG } from "@/core/catalog";
import { useEditor } from "@/lib/store";

const ICONS: Record<string, typeof SparklesIcon> = {
  sparkles: SparklesIcon,
  "gamepad-2": Gamepad2Icon,
  briefcase: BriefcaseIcon,
  code: CodeIcon,
  palette: PaletteIcon,
};

const ORDER = ["essentials", "gaming", "office", "developer", "creative"];

export function TemplateBar() {
  const t = useTranslations("home");
  const locale = useLocale() as "de" | "en";
  const addTemplate = useEditor((s) => s.addTemplate);
  const templates = [...CATALOG.templates].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground mr-1 text-sm">{t("templates")}</span>
      {templates.map((tpl) => {
        const Icon = ICONS[tpl.icon] ?? SparklesIcon;
        return (
          <Button
            key={tpl.id}
            variant="secondary"
            size="sm"
            title={tpl.description[locale]}
            onClick={() => {
              const count = addTemplate(tpl.id);
              toast.success(`${tpl.name[locale]} · ${t("templateAdded", { count })}`);
            }}
          >
            <Icon aria-hidden />
            {tpl.name[locale]}
            <PlusIcon className="text-muted-foreground" aria-hidden />
          </Button>
        );
      })}
    </div>
  );
}
