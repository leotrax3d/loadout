"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CATEGORY_IDS } from "@/core/catalog-schema";
import { useEditor } from "@/lib/store";
import { useHashSync } from "@/lib/use-hash-sync";
import { CatalogBrowser } from "./catalog-browser";
import { Board, MobileBar } from "./cart";
import { SearchInput, SearchResults } from "./search-box";
import { SystemPicker } from "./system-picker";
import { TemplateBar } from "./template-bar";

export function Editor() {
  useHashSync();
  const t = useTranslations();
  const system = useEditor((s) => s.system);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const searching = query.trim().length >= 2;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-2 pb-32 sm:pt-6 sm:px-6 lg:pb-16">
      <section className="border-foreground grid gap-6 border-t-4 pt-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <h1 className="text-[clamp(2.5rem,6vw,4rem)] leading-[1.02] font-extrabold tracking-[-0.03em] [font-stretch:112%]">
          {t("home.headline1")}
          <br />
          {t("home.headline2")}
        </h1>
        <SystemPicker />
      </section>

      {system ? (
        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="min-w-0 space-y-5">
            <SearchInput value={query} onChange={setQuery} />
            {searching ? (
              <SearchResults query={query.trim()} />
            ) : (
              <>
                <TemplateBar />
                <Tabs value={category} onValueChange={(v) => setCategory(String(v))}>
                  <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                    <TabsList variant="line" aria-label={t("home.categories")} className="w-max">
                      {["all", ...CATEGORY_IDS].map((c) => (
                        <TabsTrigger key={c} value={c}>
                          {c === "all" ? t("home.all") : t(`categories.${c}`)}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </div>
                </Tabs>
                <CatalogBrowser category={category} />
              </>
            )}
          </div>
          <Board />
        </div>
      ) : (
        <p className="text-muted-foreground mt-10 text-lg">{t("home.chooseSystemFirst")}</p>
      )}
      <MobileBar />
    </div>
  );
}
