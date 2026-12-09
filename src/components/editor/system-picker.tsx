"use client";

import { useTranslations } from "next-intl";
import { siArchlinux, siDebian, siFedora } from "simple-icons";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { isSystemId, SYSTEM_IDS, type SystemId } from "@/core/systems";
import { useEditor } from "@/lib/store";
import { cn } from "@/lib/utils";

const LINUX_ICONS = { debian: siDebian, fedora: siFedora, arch: siArchlinux } as const;

export function SystemGlyph({ system, className }: { system: SystemId; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-4 shrink-0 fill-current", className)}>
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
    <ToggleGroup
      variant="outline"
      size="lg"
      spacing={0}
      aria-label={t("home.stepSystem")}
      value={system ? [system] : []}
      onValueChange={(v) => {
        const next = v[v.length - 1];
        if (isSystemId(next)) setSystem(next);
      }}
      className="w-full shrink-0 sm:w-fit"
    >
      {SYSTEM_IDS.map((id) => (
        <ToggleGroupItem
          key={id}
          value={id}
          title={t(`systems.${id}.detail`)}
          className="data-[pressed]:bg-primary data-[pressed]:text-primary-foreground data-[pressed]:border-primary h-11 flex-1 px-2 font-semibold sm:flex-none sm:px-4"
        >
          <SystemGlyph system={id} />
          {t(`systems.${id}.short`)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
