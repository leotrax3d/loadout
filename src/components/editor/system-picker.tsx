"use client";

import { useTranslations } from "next-intl";
import { siArchlinux, siDebian, siFedora } from "simple-icons";
import { SYSTEM_IDS, type SystemId } from "@/core/systems";
import { useEditor } from "@/lib/store";
import { cn } from "@/lib/utils";

const LINUX_ICONS = { debian: siDebian, fedora: siFedora, arch: siArchlinux } as const;

function SystemGlyph({ system }: { system: SystemId }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-8 shrink-0 fill-current">
      <path
        d={
          system === "windows"
            ? "M2 4.6 10 3.5v7.8H2zm0 14.8 8 1.1v-7.7H2zm9 1.3L22 22v-9.2H11zM11 3.3v8h11V2z"
            : LINUX_ICONS[system].path
        }
      />
    </svg>
  );
}

export function SystemPicker() {
  const t = useTranslations();
  const system = useEditor((s) => s.system);
  const setSystem = useEditor((s) => s.setSystem);

  return (
    <section aria-labelledby="step-system">
      <h2 id="step-system" className="mb-3 text-lg font-semibold">
        {t("home.stepSystem")}
      </h2>
      <div role="radiogroup" aria-labelledby="step-system" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {SYSTEM_IDS.map((id) => {
          const selected = system === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setSystem(id)}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-4 text-left transition-colors outline-none",
                "hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                selected ? "border-primary bg-accent ring-1 ring-primary" : "bg-card",
              )}
            >
              <SystemGlyph system={id} />
              <span className="min-w-0">
                <span className="block font-medium">{t(`systems.${id}.name`)}</span>
                <span className="text-muted-foreground block truncate text-xs">{t(`systems.${id}.detail`)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
