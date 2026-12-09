"use client";

import { SearchIcon, SearchXIcon, XIcon } from "lucide-react";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { CATALOG } from "@/core/catalog";
import { availableSources, itemFromCatalog, keyFor, type SelectionItem } from "@/core/selection";
import type { MergedHit, SearchResponse } from "@/core/search/types";
import { SOURCE_LABELS, SOURCE_SHORT, sourcesFor, type SourceId } from "@/core/systems";
import { useEditor } from "@/lib/store";
import { cn } from "@/lib/utils";
import { AppRow, ROW_GRID } from "./app-card";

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

export function SearchInput({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  const t = useTranslations("search");
  return (
    <InputGroup className={cn("h-11", className)}>
      <InputGroupAddon>
        <SearchIcon aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("placeholder")}
        aria-label={t("label")}
        autoComplete="off"
        className="text-base"
      />
      {value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton size="icon-xs" aria-label={t("clear")} onClick={() => onChange("")}>
            <XIcon aria-hidden />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}

export function SearchResults({ query }: { query: string }) {
  const t = useTranslations("search");
  const locale = useLocale() as "de" | "en";
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const addItem = useEditor((s) => s.addItem);
  const removeItem = useEditor((s) => s.removeItem);
  const toggleApp = useEditor((s) => s.toggleApp);
  const q = useDebounced(query, 300);
  const [state, setState] = useState<{ q: string; system?: string; data?: SearchResponse; error?: boolean }>({ q: "" });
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

  // Catalog matches show instantly, before the live search answers.
  const catalogHits = useMemo(() => {
    if (!system) return [];
    const n = normalize(query);
    return CATALOG.apps
      .filter((a) => availableSources(itemFromCatalog(a.id)!, system).length > 0)
      .filter(
        (a) =>
          normalize(a.name).includes(n) ||
          a.tags.some((tag) => normalize(tag).includes(n)) ||
          Object.values(a.packages).some((p) => p && normalize(p).includes(n)),
      )
      .slice(0, 14);
  }, [query, system]);

  if (!system) return null;
  const current = state.q === q && state.system === system && q === query;
  const loading = !current;
  const catalogIds = new Set(catalogHits.map((a) => a.id));
  const liveHits: MergedHit[] = ((current && state.data?.hits) || []).filter((h) => !h.app || !catalogIds.has(h.app));
  const errors = current ? (state.data?.errors ?? []) : [];

  const toggleHit = (hit: MergedHit) => {
    const key = keyFor(hit.app, hit.packages);
    if (selected.has(key)) return removeItem(key);
    const item: SelectionItem = { key, name: hit.name, packages: hit.packages, ...(hit.app ? { app: hit.app } : {}) };
    addItem(item);
  };

  return (
    <div className="space-y-6" aria-live="polite">
      {catalogHits.length > 0 && (
        <div className={ROW_GRID}>
          {catalogHits.map((app) => (
            <AppRow
              key={app.id}
              name={app.name}
              appId={app.id}
              description={app.description[locale]}
              checked={selected.has(app.id)}
              onToggle={() => toggleApp(app.id)}
            />
          ))}
        </div>
      )}

      <section className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          {t("more")}
          {loading && <Spinner className="text-muted-foreground" />}
          {errors.length > 0 && (
            <span className="text-muted-foreground font-normal" title={errors.map((e) => SOURCE_LABELS[e as SourceId] ?? e).join(", ")}>
              ({t("partial")})
            </span>
          )}
        </div>
        {loading && liveHits.length === 0 ? (
          <div className={ROW_GRID}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}
          </div>
        ) : liveHits.length > 0 ? (
          <div className={ROW_GRID}>
            {liveHits.map((hit) => {
              const key = keyFor(hit.app, hit.packages);
              const sources = sourcesFor(system).filter((s) => hit.packages[s]);
              return (
                <AppRow
                  key={key}
                  name={hit.name}
                  appId={hit.app}
                  description={hit.description}
                  badges={sources.map((s) => SOURCE_SHORT[s])}
                  checked={selected.has(key)}
                  onToggle={() => toggleHit(hit)}
                />
              );
            })}
          </div>
        ) : (
          catalogHits.length === 0 && (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchXIcon />
                </EmptyMedia>
                <EmptyTitle>{t("noResults", { query })}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )
        )}
      </section>
    </div>
  );
}
