"use client";

import { ArrowRightIcon, PackageIcon, Trash2Icon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { availableSources, buildConfig, resolveSource } from "@/core/selection";
import { SOURCE_LABELS, type SourceId } from "@/core/systems";
import type { Locale } from "@/i18n/config";
import { useEditor } from "@/lib/store";
import { cn } from "@/lib/utils";
import { AppIcon } from "./app-icon";
import { ExportDialog } from "./export-dialog";

function SelectionList() {
  const t = useTranslations();
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const removeItem = useEditor((s) => s.removeItem);
  const setSource = useEditor((s) => s.setSource);

  return (
    <ul className="space-y-1" aria-label={t("cart.title")}>
      {items.map((item) => {
        const source = system ? resolveSource(item, system) : null;
        const sources = system ? availableSources(item, system) : [];
        return (
          <li key={item.key} className="hover:bg-accent/60 flex items-center gap-2.5 rounded-lg px-2 py-1.5">
            <AppIcon appId={item.app} name={item.name} className="size-6" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.name}</span>
            {!source && (
              <span className="text-destructive flex items-center gap-1 text-xs" title={t("cart.unavailable", { system: "" })}>
                <TriangleAlertIcon className="size-3.5" aria-hidden />
                {t("cart.none")}
              </span>
            )}
            {source && sources.length > 1 && (
              <Select value={source} onValueChange={(v) => v && setSource(item.key, v as SourceId)}>
                <SelectTrigger size="sm" aria-label={t("cart.source", { name: item.name })} className="w-24 shrink-0">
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
              <span className="text-muted-foreground w-24 shrink-0 px-2.5 text-xs">{SOURCE_LABELS[source]}</span>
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
  );
}

function useInstallable() {
  const locale = useLocale() as Locale;
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  return useMemo(
    () => (system ? (buildConfig(items, system, locale).config?.items.length ?? 0) : 0),
    [items, system, locale],
  );
}

/** Desktop: sticky glass panel with the selection and the install button. */
export function Board() {
  const t = useTranslations("cart");
  const items = useEditor((s) => s.items);
  const clear = useEditor((s) => s.clear);
  const installable = useInstallable();
  const [exportOpen, setExportOpen] = useState(false);

  return (
    <aside className="hidden lg:block">
      <Card className="glass sticky top-6 max-h-[calc(100svh-3rem)] gap-0 py-0">
        <CardHeader className="border-b py-4">
          <CardTitle className="text-base">{t("title")}</CardTitle>
          <CardDescription aria-live="polite">{t("count", { count: items.length })}</CardDescription>
          {items.length > 0 && (
            <CardAction>
              <Button variant="ghost" size="icon-sm" aria-label={t("clear")} onClick={clear}>
                <Trash2Icon aria-hidden />
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="min-h-0 flex-1 overflow-y-auto px-2 py-2 [mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]">
          {items.length === 0 ? (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <PackageIcon />
                </EmptyMedia>
                <EmptyDescription>{t("empty")}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <SelectionList />
          )}
        </CardContent>
        <CardFooter className="border-t py-4">
          <Button size="lg" className="w-full" disabled={!installable} onClick={() => setExportOpen(true)}>
            {t("export")}
            <ArrowRightIcon aria-hidden />
          </Button>
        </CardFooter>
      </Card>
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </aside>
  );
}

/** Mobile: glass bar at the bottom, selection in a sheet. */
export function MobileBar() {
  const t = useTranslations("cart");
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const clear = useEditor((s) => s.clear);
  const installable = useInstallable();
  const [exportOpen, setExportOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const count = items.length;

  const openExport = () => {
    setSheetOpen(false);
    setExportOpen(true);
  };

  return (
    <div className="lg:hidden">
      <div
        className={cn(
          "fixed inset-x-3 bottom-3 z-40 transition-all duration-300",
          count === 0 || !system ? "pointer-events-none translate-y-24 opacity-0" : "translate-y-0 opacity-100",
        )}
      >
        <div className="glass flex items-center gap-2 rounded-2xl p-2">
          <Button variant="ghost" className="min-w-0 flex-1 justify-start" onClick={() => setSheetOpen(true)}>
            <span className="flex -space-x-1.5">
              {items.slice(-3).map((i) => (
                <AppIcon key={i.key} appId={i.app} name={i.name} className="size-6" />
              ))}
            </span>
            <span className="truncate" aria-live="polite">
              {t("count", { count })}
            </span>
          </Button>
          <Button disabled={!installable} onClick={openExport}>
            {t("export")}
            <ArrowRightIcon aria-hidden />
          </Button>
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="glass max-h-[85svh] gap-0 rounded-t-2xl">
          <SheetHeader className="border-b">
            <SheetTitle>{t("count", { count })}</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <SelectionList />
          </div>
          <div className="flex gap-2 border-t p-4">
            <Button
              variant="outline"
              size="lg"
              aria-label={t("clear")}
              onClick={() => {
                clear();
                setSheetOpen(false);
              }}
            >
              <Trash2Icon aria-hidden />
            </Button>
            <Button size="lg" className="flex-1" disabled={!installable} onClick={openExport}>
              {t("export")}
              <ArrowRightIcon aria-hidden />
            </Button>
          </div>
        </SheetContent>
      </Sheet>
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </div>
  );
}
