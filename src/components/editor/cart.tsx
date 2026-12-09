"use client";

import { ShoppingBasketIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getApp } from "@/core/catalog";
import { availableSources, buildConfig, resolveSource } from "@/core/selection";
import { SOURCE_LABELS, type SourceId } from "@/core/systems";
import { computeWarnings } from "@/core/warnings";
import type { Locale } from "@/i18n/config";
import { useEditor } from "@/lib/store";
import { AppIcon } from "./app-icon";
import { ExportDialog } from "./export-dialog";
import { WarningsList } from "./warnings-list";

function CartContent({ onExport }: { onExport: () => void }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const removeItem = useEditor((s) => s.removeItem);
  const setSource = useEditor((s) => s.setSource);
  const clear = useEditor((s) => s.clear);

  const built = useMemo(() => (system ? buildConfig(items, system, locale) : null), [items, system, locale]);
  const warnings = useMemo(() => (built?.config ? computeWarnings(built.config) : []), [built]);
  const systemName = system ? t(`systems.${system}.name`) : "";
  const installable = built?.config?.items.length ?? 0;

  return (
    <div className="flex h-full flex-col gap-3">
      {items.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("cart.empty")}</p>
      ) : (
        <ul className="-mx-1 flex-1 space-y-1 overflow-y-auto px-1" aria-label={t("cart.title")}>
          {items.map((item) => {
            const source = system ? resolveSource(item, system) : null;
            const sources = system ? availableSources(item, system) : [];
            const app = item.app ? getApp(item.app) : undefined;
            return (
              <li key={item.key} className="flex items-center gap-2 rounded-lg py-1">
                <AppIcon icon={app?.icon} name={item.name} className="size-6 text-xs" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.name}</span>
                  {system && !source && (
                    <Badge variant="destructive" className="mt-0.5">
                      <TriangleAlertIcon aria-hidden />
                      {t("cart.unavailable", { system: systemName })}
                    </Badge>
                  )}
                </span>
                {source && sources.length > 1 && (
                  <Select value={source} onValueChange={(v) => v && setSource(item.key, v as SourceId)}>
                    <SelectTrigger size="sm" aria-label={t("cart.source", { name: item.name })} className="min-w-24">
                      <SelectValue>{(v: string) => SOURCE_LABELS[v as SourceId] ?? v}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {sources.map((s) => (
                        <SelectItem key={s} value={s}>
                          {SOURCE_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {source && sources.length === 1 && (
                  <Badge variant="secondary" aria-label={t("cart.source", { name: item.name })}>
                    {SOURCE_LABELS[source]}
                  </Badge>
                )}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("cart.remove", { name: item.name })}
                  onClick={() => removeItem(item.key)}
                >
                  <XIcon aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {warnings.length > 0 && <WarningsList warnings={warnings} title={t("cart.warnings")} />}
      <div className="flex gap-2">
        <Button className="flex-1" size="lg" disabled={!installable} onClick={onExport}>
          {t("cart.export")}
        </Button>
        {items.length > 0 && (
          <Button variant="outline" size="lg" onClick={clear}>
            {t("cart.clear")}
          </Button>
        )}
      </div>
    </div>
  );
}

export function Cart() {
  const t = useTranslations("cart");
  const count = useEditor((s) => s.items.length);
  const [exportOpen, setExportOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const openExport = () => {
    setSheetOpen(false);
    setExportOpen(true);
  };

  return (
    <>
      {/* Desktop: sticky sidebar */}
      <aside
        aria-labelledby="cart-heading"
        className="bg-card sticky top-4 hidden max-h-[calc(100vh-2rem)] flex-col gap-3 rounded-xl border p-4 lg:flex"
      >
        <h2 id="cart-heading" className="flex items-center justify-between font-semibold">
          {t("title")}
          <Badge variant="secondary" aria-live="polite">
            {t("count", { count })}
          </Badge>
        </h2>
        <CartContent onExport={openExport} />
      </aside>

      {/* Mobile: bottom bar + sheet */}
      <div className="bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t p-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <Button variant="outline" className="flex-1" onClick={() => setSheetOpen(true)}>
            <ShoppingBasketIcon aria-hidden />
            <span aria-live="polite">{t("count", { count })}</span>
          </Button>
          <Button className="flex-1" disabled={count === 0} onClick={openExport}>
            {t("export")}
          </Button>
        </div>
      </div>
      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85vh]">
          <SheetHeader>
            <SheetTitle>{t("title")}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            <CartContent onExport={openExport} />
          </div>
        </SheetContent>
      </Sheet>
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </>
  );
}
