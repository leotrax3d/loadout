"use client";

import { BookmarkIcon, ImportIcon, MonitorIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia } from "@/components/ui/empty";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CATEGORY_IDS } from "@/core/catalog-schema";
import { useEditor } from "@/lib/store";
import { useHashSync } from "@/lib/use-hash-sync";
import { CatalogBrowser } from "./catalog-browser";
import { CatalogNav, useCategoryCounts } from "./catalog-nav";
import { ImportDialog } from "./import-dialog";
import { RecentLists, SavedListsDialog } from "./saved-lists";
import { Board, MobileBar } from "./cart";
import { SearchInput, SearchResults } from "./search-box";
import { SystemPicker } from "./system-picker";
import { TemplateBar } from "./template-bar";

export function Editor() {
  useHashSync();
  const t = useTranslations();
  const system = useEditor((s) => s.system);
  const setSystem = useEditor((s) => s.setSystem);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const counts = useCategoryCounts();
  const searching = query.trim().length >= 2;

  // Windows can be detected reliably; Linux distributions cannot.
  useEffect(() => {
    if (!useEditor.getState().system && !location.hash && /Windows/.test(navigator.userAgent)) setSystem("windows");
  }, [setSystem]);

  // Import: button, or paste a link/list anywhere outside a text field.
  const [importState, setImportState] = useState({ open: false, text: "", n: 0 });
  const openImport = (text = "") => setImportState((s) => ({ open: true, text, n: s.n + 1 }));
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable=true]")) return;
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (!text.trim()) return;
      e.preventDefault();
      setImportState((s) => ({ open: true, text, n: s.n + 1 }));
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  const [listsOpen, setListsOpen] = useState(false);

  const pickCategory = (c: string) => {
    setCategory(c);
    setQuery("");
  };
  const categoryLabel = category === "all" ? t("home.all") : t(`categories.${category}`);

  return (
    <div className="mx-auto max-w-[88rem] px-4 pb-32 sm:px-6 lg:pb-12">
      <div className="bg-background z-30 -mx-4 flex flex-col gap-2 border-b px-4 pb-4 sm:-mx-6 sm:flex-row sm:px-6 lg:sticky lg:top-0 lg:pt-4">
        <SystemPicker />
        <div className="flex min-w-0 flex-1 gap-2">
          {system && <SearchInput value={query} onChange={setQuery} className="flex-1" />}
          <Button
            variant="outline"
            className="ml-auto h-11 shrink-0 max-sm:w-11"
            aria-label={t("lists.title")}
            onClick={() => setListsOpen(true)}
          >
            <BookmarkIcon aria-hidden />
            <span className="max-sm:sr-only">{t("lists.button")}</span>
          </Button>
          <Button
            variant="outline"
            className="h-11 shrink-0 max-sm:w-11"
            aria-label={t("import.button")}
            onClick={() => openImport()}
          >
            <ImportIcon aria-hidden />
            <span className="max-sm:sr-only">{t("import.button")}</span>
          </Button>
        </div>
      </div>
      <ImportDialog
        key={importState.n}
        open={importState.open}
        initialText={importState.text}
        onOpenChange={(open) => setImportState((s) => ({ ...s, open }))}
      />
      <SavedListsDialog open={listsOpen} onOpenChange={setListsOpen} />

      {!system ? (
        <Empty className="mt-6 border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <MonitorIcon />
            </EmptyMedia>
            <EmptyDescription>{t("home.chooseSystemFirst")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" size="sm" onClick={() => openImport()}>
              <ImportIcon aria-hidden />
              {t("import.button")}
            </Button>
            <div className="mt-4 w-full max-w-xs">
              <RecentLists />
            </div>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-8 pt-6 lg:grid-cols-[13rem_minmax(0,1fr)_20rem] xl:grid-cols-[14rem_minmax(0,1fr)_22rem]">
          <CatalogNav category={searching ? "" : category} onCategory={pickCategory} />

          <div className="min-w-0 space-y-4">
            <div className="space-y-4 lg:hidden">
              <TemplateBar />
              {!searching && (
                <Tabs value={category} onValueChange={(v) => setCategory(String(v))}>
                  <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                    <TabsList variant="line" aria-label={t("home.categories")} className="w-max">
                      {["all", ...CATEGORY_IDS]
                        .filter((c) => counts[c])
                        .map((c) => (
                          <TabsTrigger key={c} value={c}>
                            {c === "all" ? t("home.all") : t(`categories.${c}`)}
                          </TabsTrigger>
                        ))}
                    </TabsList>
                  </div>
                </Tabs>
              )}
            </div>

            {searching ? (
              <div key="search" className="animate-in fade-in-0 duration-200">
                <SearchResults query={query.trim()} />
              </div>
            ) : (
              <>
                <h2 className="hidden items-baseline gap-2 text-xl font-semibold tracking-tight lg:flex">
                  {categoryLabel}
                  <span className="text-muted-foreground text-sm font-normal tabular-nums">{counts[category] ?? 0}</span>
                </h2>
                <CatalogBrowser category={category} />
              </>
            )}
          </div>

          <Board />
        </div>
      )}
      <MobileBar />
    </div>
  );
}
