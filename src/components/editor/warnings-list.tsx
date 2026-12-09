"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LoadoutWarning } from "@/core/warnings";

export function WarningsList({ warnings, title }: { warnings: LoadoutWarning[]; title?: string }) {
  const t = useTranslations("warnings");
  if (warnings.length === 0) return null;
  return (
    <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
      {title && <p className="mb-1 font-medium">{title}</p>}
      <ul className="space-y-1.5">
        {warnings.map((w) => (
          <li key={w.id} className="flex gap-2">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
            <span>{t(w.id, w.values ?? {})}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
