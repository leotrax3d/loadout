"use client";

import { useTranslations } from "next-intl";
import { useEditor } from "@/lib/store";
import { useHashSync } from "@/lib/use-hash-sync";
import { Cart } from "./cart";
import { CatalogBrowser } from "./catalog-browser";
import { SearchBox } from "./search-box";
import { SystemPicker } from "./system-picker";
import { TemplateBar } from "./template-bar";

export function Editor() {
  useHashSync();
  const t = useTranslations("home");
  const system = useEditor((s) => s.system);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-28 lg:pb-12">
      <header className="mb-8 max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{t("headline")}</h1>
        <p className="text-muted-foreground mt-3 text-base sm:text-lg">{t("lead")}</p>
      </header>
      <SystemPicker />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <h2 className="text-lg font-semibold">{t("stepApps")}</h2>
          {system ? (
            <>
              <TemplateBar />
              <SearchBox />
              <CatalogBrowser />
            </>
          ) : (
            <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center">{t("chooseSystemFirst")}</p>
          )}
        </div>
        <Cart />
      </div>
    </div>
  );
}
