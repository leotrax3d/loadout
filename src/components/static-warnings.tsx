import { TriangleAlertIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { LoadoutWarning } from "@/core/warnings";

export async function StaticWarnings({ warnings }: { warnings: LoadoutWarning[] }) {
  const t = await getTranslations("warnings");
  if (!warnings.length) return null;
  return (
    <ul className="space-y-1.5 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
      {warnings.map((w) => (
        <li key={w.id} className="flex gap-2">
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
          <span>{t(w.id, w.values ?? {})}</span>
        </li>
      ))}
    </ul>
  );
}
