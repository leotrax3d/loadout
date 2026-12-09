"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScriptPreview } from "./editor/script-preview";

export function LoadoutScript({ script, lang }: { script: string; lang: "bash" | "powershell" }) {
  const t = useTranslations("export");
  const [open, setOpen] = useState(false);
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">{t("reviewHint")}</p>
        <Button variant="outline" size="sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? t("hidePreview") : t("preview")}
        </Button>
      </div>
      {open && <ScriptPreview code={script} lang={lang} />}
    </section>
  );
}
