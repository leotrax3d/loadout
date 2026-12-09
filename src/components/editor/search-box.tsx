"use client";

import { CheckIcon, LoaderCircleIcon, PlusIcon, SearchIcon, XIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATALOG } from "@/core/catalog";
import { keyFor, type SelectionItem } from "@/core/selection";
import type { MergedHit, SearchResponse } from "@/core/search/types";
import { SOURCE_LABELS, SOURCE_SHORT, sourcesFor, type SourceId } from "@/core/systems";
import { useEditor } from "@/lib/store";
import { AppIcon } from "./app-icon";

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function normalize(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
}

export function SearchBox() {
  const t = useTranslations("search");
  const locale = useLocale() as "de" | "en";
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const addItem = useEditor((s) => s.addItem);
  const removeItem = useEditor((s) => s.removeItem);
  const [query, setQuery] = useState("");
  const q = useDebounced(query.trim(), 350);
  // Results are keyed by query: while the debounced query has no result yet, we are loading.
  const [state, setState] = useState<{ q: string; system?: string; data?: SearchResponse; error?: boolean }>({
    q: "",
  });
  const selected = useMemo(() => new Set(items.map((i) => i.key)), [items]);

  useEffect(() => {
    if (!system || q.length < 2) return;
    const controller = new AbortController();
    fetch(`/api/search?system=${system}&q=${encodeURIComponent(q)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        return (await res.json()) as SearchResponse;
      })
      .then((data) => setState({ q, system, data }))
      .catch((e: unknown) => {
        if ((e as Error).name !== "AbortError") setState({ q, system, error: true });
      });
    return () => controller.abort();
  }, [q, system]);

  // Catalog matches are shown instantly, even before (or without) the live search.
  const catalogHits = useMemo(() => {
    if (!system || q.length < 2) return [];
    const n = normalize(q);
    return CATALOG.apps
      .filter((a) => sourcesFor(system).some((s) => a.packages[s]))
      .filter(
        (a) =>
          normalize(a.name).includes(n) ||
          a.tags.some((tag) => normalize(tag).includes(n)) ||
          Object.values(a.packages).some((p) => p && normalize(p).includes(n)),
      )
      .slice(0, 8);
  }, [q, system]);

  if (!system) return null;

  const current = state.q === q && state.system === system;
  const loading = q.length >= 2 && !current;
  const liveHits: MergedHit[] = (current && state.data?.hits) || [];
  const catalogIds = new Set(catalogHits.map((a) => a.id));
  const extraHits = liveHits.filter((h) => !h.app || !catalogIds.has(h.app));
  const errors = current ? (state.data?.errors ?? []) : [];
  const showResults = q.length >= 2;

  const toggleHit = (hit: MergedHit) => {
    const key = keyFor(hit.app, hit.packages);
    if (selected.has(key)) return removeItem(key);
    const item: SelectionItem = { key, name: hit.name, packages: hit.packages, ...(hit.app ? { app: hit.app } : {}) };
    addItem(item);
  };

  return (
    <section aria-labelledby="search-label" className="space-y-3">
      <label id="search-label" htmlFor="search" className="sr-only">
        {t("label")}
      </label>
      <div className="relative">
        <SearchIcon className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
        <Input
          id="search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("placeholder")}
          className="h-11 pr-10 pl-9 text-base"
          autoComplete="off"
          aria-describedby="search-status"
        />
        {query && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-1/2 right-1.5 -translate-y-1/2"
            aria-label={t("clear")}
            onClick={() => setQuery("")}
          >
            <XIcon aria-hidden />
          </Button>
        )}
      </div>
      <div id="search-status" aria-live="polite" className="text-muted-foreground text-xs">
        {showResults && loading && (
          <span className="inline-flex items-center gap-1">
            <LoaderCircleIcon className="size-3 animate-spin" aria-hidden />
            {t("loading")}
          </span>
        )}
        {showResults && !loading && (
          <span>{t("results", { count: catalogHits.length + extraHits.length })}</span>
        )}
      </div>
      {showResults && (
        <div className="space-y-2">
          {errors.map((e) => (
            <p key={e} role="status" className="text-xs text-amber-700 dark:text-amber-400">
              {t("sourceError", { source: SOURCE_LABELS[e as SourceId] ?? e })}
            </p>
          ))}
          {current && state.error && (
            <p role="alert" className="text-destructive text-xs">
              {t("sourceError", { source: "Loadout" })}
            </p>
          )}
          <ul className="divide-y rounded-xl border">
            {catalogHits.map((app) => {
              const checked = selected.has(app.id);
              return (
                <ResultRow
                  key={app.id}
                  name={app.name}
                  icon={app.icon}
                  description={app.description[locale]}
                  sources={sourcesFor(system).filter((s) => app.packages[s])}
                  curated={t("catalog")}
                  checked={checked}
                  onToggle={() => toggleHit({ name: app.name, app: app.id, packages: app.packages, sources: [] })}
                  addLabel={checked ? t("added") : t("add")}
                />
              );
            })}
            {extraHits.map((hit) => {
              const key = keyFor(hit.app, hit.packages);
              const checked = selected.has(key);
              return (
                <ResultRow
                  key={key}
                  name={hit.name}
                  description={hit.description}
                  sources={sourcesFor(system).filter((s) => hit.packages[s])}
                  version={hit.version}
                  checked={checked}
                  onToggle={() => toggleHit(hit)}
                  addLabel={checked ? t("added") : t("add")}
                />
              );
            })}
            {!loading && catalogHits.length + extraHits.length === 0 && (
              <li className="text-muted-foreground p-3 text-sm">{t("noResults", { query: q })}</li>
            )}
          </ul>
          {extraHits.length > 0 && <p className="text-muted-foreground text-xs">{t("liveHint")}</p>}
        </div>
      )}
    </section>
  );
}

function ResultRow(props: {
  name: string;
  icon?: string;
  description?: string;
  sources: SourceId[];
  version?: string;
  curated?: string;
  checked: boolean;
  addLabel: string;
  onToggle: () => void;
}) {
  return (
    <li className="flex items-center gap-3 p-3">
      <AppIcon icon={props.icon} name={props.name} className="size-7" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium">{props.name}</span>
          {props.version && <span className="text-muted-foreground text-xs">{props.version}</span>}
          {props.curated && <Badge>{props.curated}</Badge>}
        </div>
        {props.description && <p className="text-muted-foreground line-clamp-1 text-xs">{props.description}</p>}
        <p className="text-muted-foreground mt-0.5 font-mono text-[11px]">
          {props.sources.map((s) => SOURCE_SHORT[s]).join(" · ")}
        </p>
      </div>
      <Button
        size="sm"
        variant={props.checked ? "secondary" : "outline"}
        aria-pressed={props.checked}
        aria-label={`${props.addLabel}: ${props.name}`}
        onClick={props.onToggle}
      >
        {props.checked ? <CheckIcon aria-hidden /> : <PlusIcon aria-hidden />}
        {props.addLabel}
      </Button>
    </li>
  );
}
