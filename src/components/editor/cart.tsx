"use client";

import { PackageIcon, Trash2Icon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { availableSources, buildConfig, resolveSource } from "@/core/selection";
import { SOURCE_SHORT, sourcesFor, type SourceId } from "@/core/systems";
import type { Locale } from "@/i18n/config";
import { useEditor } from "@/lib/store";
import { cn } from "@/lib/utils";
import { AppIcon } from "./app-icon";
import { ExportDialog } from "./export-dialog";
import { RecentLists } from "./saved-lists";

const CHIP =
  "h-6 min-w-0 rounded-md px-2 text-[11px] font-medium text-muted-foreground data-[pressed]:border-foreground data-[pressed]:bg-foreground data-[pressed]:text-background";

function SelectionList() {
  const t = useTranslations();
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const removeItem = useEditor((s) => s.removeItem);
  const setSource = useEditor((s) => s.setSource);

  return (
    <ul className="space-y-0.5" aria-label={t("cart.title")}>
      {items.map((item) => {
        const source = system ? resolveSource(item, system) : null;
        const sources = system ? availableSources(item, system) : [];
        return (
          <li
            key={item.key}
            className="animate-in fade-in-0 slide-in-from-right-2 hover:bg-accent/50 flex items-center gap-2.5 rounded-lg px-2 py-1.5 duration-200"
          >
            <AppIcon appId={item.app} name={item.name} className="size-7" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm leading-tight font-medium">{item.name}</p>
              {!source ? (
                <p className="text-destructive mt-1 flex items-center gap-1 text-[11px]">
                  <TriangleAlertIcon className="size-3" aria-hidden />
                  {t("cart.none")}
                </p>
              ) : sources.length > 1 ? (
                <ToggleGroup
                  variant="outline"
                  size="sm"
                  spacing={1}
                  aria-label={t("cart.source", { name: item.name })}
                  value={[source]}
                  onValueChange={(v) => {
                    const next = v[v.length - 1];
                    if (next) setSource(item.key, next as SourceId);
                  }}
                  className="mt-1 flex-wrap"
                >
                  {sources.map((s) => (
                    <ToggleGroupItem key={s} value={s} className={CHIP}>
                      {SOURCE_SHORT[s]}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              ) : (
                <p className="text-muted-foreground mt-1 text-[11px] leading-6">{SOURCE_SHORT[source]}</p>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground hover:text-foreground"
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

/** Switches all items to one source at once (only shown when there is a choice). */
function SourceForAll() {
  const t = useTranslations("cart");
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const setAllSources = useEditor((s) => s.setAllSources);
  if (!system) return null;
  const offered = sourcesFor(system).filter((s) => items.some((i) => availableSources(i, system).includes(s)));
  if (offered.length < 2 || !items.some((i) => availableSources(i, system).length > 1)) return null;
  // Pressed when every item that can use it does use it.
  const active = offered.filter((s) =>
    items.every((i) => !availableSources(i, system).includes(s) || resolveSource(i, system) === s),
  );
  return (
    <div className="flex items-center gap-2 border-b px-4 py-2.5">
      <span className="text-muted-foreground text-xs">{t("sourceAll")}</span>
      <ToggleGroup
        variant="outline"
        size="sm"
        spacing={1}
        aria-label={t("sourceAll")}
        value={active.slice(0, 1)}
        onValueChange={(v) => {
          const next = v[v.length - 1];
          if (next) setAllSources(next as SourceId);
        }}
        className="flex-wrap"
      >
        {offered.map((s) => (
          <ToggleGroupItem key={s} value={s} className={CHIP}>
            {SOURCE_SHORT[s]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

/** Empties the list; the toast brings it back. */
function useClearWithUndo() {
  const t = useTranslations("lists");
  const clear = useEditor((s) => s.clear);
  const replace = useEditor((s) => s.replace);
  return () => {
    const items = useEditor.getState().items;
    clear();
    toast(t("cleared", { count: items.length }), { action: { label: t("undo"), onClick: () => replace({ items }) } });
  };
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

/** Desktop: sticky panel with the selection and the install button. */
export function Board() {
  const t = useTranslations("cart");
  const items = useEditor((s) => s.items);
  const clear = useClearWithUndo();
  const installable = useInstallable();
  const [exportOpen, setExportOpen] = useState(false);

  return (
    <aside className="hidden lg:block">
      <Card className="sticky top-24 max-h-[calc(100svh-7rem)] gap-0 py-0">
        <CardHeader className="border-b py-4">
          <CardTitle className="text-base font-semibold">{t("title")}</CardTitle>
          <CardDescription aria-live="polite" className="tabular-nums">{t("count", { count: items.length })}</CardDescription>
          {items.length > 0 && (
            <CardAction>
              <Button variant="ghost" size="icon-sm" aria-label={t("clear")} onClick={clear}>
                <Trash2Icon aria-hidden />
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <SourceForAll />
        <CardContent className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
          {items.length === 0 ? (
            <Empty className="py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <PackageIcon />
                </EmptyMedia>
                <EmptyDescription>{t("empty")}</EmptyDescription>
              </EmptyHeader>
              <RecentLists />
            </Empty>
          ) : (
            <SelectionList />
          )}
        </CardContent>
        <CardFooter className="border-t py-4">
          <Button size="lg" className="w-full" disabled={!installable} onClick={() => setExportOpen(true)}>
            {t("export")}
          </Button>
        </CardFooter>
      </Card>
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </aside>
  );
}

/** Mobile: bar at the bottom, selection in a sheet. */
export function MobileBar() {
  const t = useTranslations("cart");
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const clear = useClearWithUndo();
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
        <Card className="flex-row items-center gap-2 p-2">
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
          </Button>
        </Card>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85svh] gap-0 rounded-t-2xl">
          <SheetHeader className="border-b">
            <SheetTitle>{t("count", { count })}</SheetTitle>
          </SheetHeader>
          <SourceForAll />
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
            </Button>
          </div>
        </SheetContent>
      </Sheet>
      <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
    </div>
  );
}
