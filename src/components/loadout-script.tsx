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
      <div>
        <Button variant="ghost" size="sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? t("hidePreview") : t("preview")}
        </Button>
      </div>
      {open && <ScriptPreview code={script} lang={lang} />}
    </section>
  );
}
