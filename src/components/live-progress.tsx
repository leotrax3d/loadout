"use client";

import { CheckIcon, MinusIcon, RotateCwIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { AppIcon } from "@/components/editor/app-icon";
import { SystemGlyph } from "@/components/editor/system-picker";
import { buttonVariants } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import type { LoadoutConfig } from "@/core/config";
import { SOURCE_SHORT, type SourceId } from "@/core/systems";
import type { StoredLiveEvent } from "@/lib/live";
import { cn } from "@/lib/utils";

type State = "pending" | "run" | "ok" | "skip" | "fail";
interface Row {
  key: string;
  name: string;
  app?: string;
  source: SourceId;
  state: State;
  seconds: number;
  startedAt?: number;
}

const POLL_MS = 1500;
const FINAL: State[] = ["ok", "skip", "fail"];

function useLiveEvents(sid: string) {
  const [events, setEvents] = useState<StoredLiveEvent[]>([]);
  const done = events.some((e) => e.t === "done");
  useEffect(() => {
    if (done) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        const res = await fetch(`/api/live/${sid}`, { cache: "no-store" });
        if (res.ok) {
          const body = (await res.json()) as { events: StoredLiveEvent[] };
          if (!stop) setEvents(body.events);
        }
      } catch {
        /* network hiccup: try again */
      }
      if (!stop) timer = setTimeout(tick, document.hidden ? POLL_MS * 4 : POLL_MS);
    };
    tick();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [sid, done]);
  return events;
}

function useConfig(id: string | undefined) {
  const [config, setConfig] = useState<{ id: string; config: LoadoutConfig } | null>(null);
  useEffect(() => {
    if (!id) return;
    let stop = false;
    fetch(`/api/loadouts/${id}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ config: LoadoutConfig }>) : null))
      .then((b) => {
        if (b && !stop) setConfig({ id, config: b.config });
      })
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [id]);
  return config && config.id === id ? config.config : null;
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

function StateIcon({ state }: { state: State }) {
  if (state === "run") return <Spinner className="size-4" />;
  if (state === "ok")
    return (
      <span className="bg-foreground text-background animate-in zoom-in-50 flex size-5 items-center justify-center rounded-full">
        <CheckIcon className="size-3" strokeWidth={3} />
      </span>
    );
  if (state === "fail")
    return (
      <span className="bg-destructive animate-in zoom-in-50 flex size-5 items-center justify-center rounded-full text-white">
        <XIcon className="size-3" strokeWidth={3} />
      </span>
    );
  if (state === "skip") return <MinusIcon className="text-muted-foreground size-4" />;
  return <span className="border-muted-foreground/40 size-2 rounded-full border" />;
}

export function LiveProgress({ sid }: { sid: string }) {
  const t = useTranslations("live");
  const events = useLiveEvents(sid);
  const start = events.find((e) => e.t === "start");
  const done = events.find((e) => e.t === "done");
  const config = useConfig(start?.t === "start" ? start.id : undefined);
  const now = useNow(!done);

  const rows = useMemo(() => {
    const map = new Map<string, Row>();
    for (const item of config?.items ?? []) {
      const key = `${item.source}:${item.pkg}`;
      map.set(key, { key, name: item.name, app: item.app, source: item.source, state: "pending", seconds: 0 });
    }
    for (const e of events) {
      if (e.t !== "item") continue;
      const key = `${e.src}:${e.pkg}`;
      const row = map.get(key) ?? { key, name: e.n, source: e.src, state: "pending" as State, seconds: 0 };
      // Final states win over "run" (events may arrive out of order).
      // Repeated "run" events are heartbeats: keep the first start time.
      if (e.s === "run") {
        if (!FINAL.includes(row.state) && row.state !== "run") Object.assign(row, { state: "run", startedAt: e.at });
      } else {
        Object.assign(row, { state: e.s, seconds: e.d });
      }
      map.set(key, row);
    }
    return [...map.values()];
  }, [config, events]);

  const total = start?.t === "start" ? start.total : rows.length;
  const finished = rows.filter((r) => FINAL.includes(r.state)).length;
  const current = rows.find((r) => r.state === "run");
  // The running package moves the bar too: quickly at first, then slower, never
  // reaching its full share, so the bar is always moving while the script works.
  const lastAt = events.at(-1)?.at ?? 0;
  const stale = !done && events.length > 0 && now - lastAt > 45_000;
  const runningFor = current?.startedAt ? Math.max(0, now - current.startedAt) / 1000 : 0;
  const partial = current && !stale ? 0.92 * (1 - Math.exp(-runningFor / 45)) : 0;
  const progress = done ? 1 : total ? Math.min(1, (finished + partial) / total) : 0;
  const percent = Math.floor(progress * 100);
  const action = start?.t === "start" ? start.action : "install";
  const failed = done?.t === "done" && done.fail > 0;

  useEffect(() => {
    document.title = done ? `✓ ${t("done")} · Loadout` : total ? `(${finished}/${total}) Loadout` : "Loadout";
  }, [done, finished, total, t]);

  if (!start) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Spinner />
            </EmptyMedia>
            <EmptyTitle className="font-normal">{t("waiting")}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 pt-4 pb-16 sm:px-6">
      <header className="animate-in fade-in-0 flex items-center gap-4">
        <div className="bg-primary text-primary-foreground flex size-12 shrink-0 items-center justify-center rounded-xl">
          {config ? <SystemGlyph system={config.system} className="size-6" /> : <RotateCwIcon className="size-5" />}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {done ? (failed ? t("doneFailed") : t("done")) : t(`heading_${action}`, { count: total })}
          </h1>
          <p className="text-muted-foreground truncate text-sm" aria-live="polite">
            {done?.t === "done"
              ? t("summary", { ok: done.ok, skip: done.skip, fail: done.fail, secs: done.secs })
              : current
                ? `${current.name} · ${SOURCE_SHORT[current.source]} · ${Math.max(0, Math.round((now - (current.startedAt ?? now)) / 1000))} s`
                : `${finished}/${total}`}
          </p>
        </div>
        <span className="text-3xl font-semibold tabular-nums">{percent}%</span>
      </header>

      <div
        className="bg-muted h-2 overflow-hidden rounded-full"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <div
          className={cn(
            "relative h-full overflow-hidden rounded-full transition-[width] duration-500 ease-linear",
            failed ? "bg-destructive" : stale ? "bg-muted-foreground" : "bg-foreground",
          )}
          style={{ width: `${Math.max(progress * 100, done ? 100 : 2)}%` }}
        >
          {!done && !stale && <span className="live-shimmer absolute inset-0" aria-hidden />}
        </div>
      </div>

      {stale && (
        <p className="animate-in fade-in-0 rounded-lg border px-4 py-3 text-sm">
          {t("stale", { secs: Math.round((now - lastAt) / 1000) })}
        </p>
      )}
      {done?.t === "done" && done.reboot === 1 && <p className="text-sm font-medium">{t("reboot")}</p>}

      <ul className="divide-y rounded-xl border">
        {rows.map((row) => (
          <li
            key={row.key}
            className={cn(
              "flex items-center gap-3 px-4 py-2.5 transition-colors duration-300",
              row.state === "run" && "bg-muted/60",
              row.state === "pending" && "opacity-60",
            )}
          >
            <AppIcon appId={row.app} name={row.name} className="size-7" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{row.name}</span>
            <span className="text-muted-foreground hidden text-xs sm:inline">{SOURCE_SHORT[row.source]}</span>
            <span className="text-muted-foreground w-24 text-right text-xs tabular-nums">
              {row.state === "run"
                ? `${Math.max(0, Math.round((now - (row.startedAt ?? now)) / 1000))} s`
                : row.state === "ok" || row.state === "fail"
                  ? `${row.seconds} s`
                  : t(row.state)}
            </span>
            <span className="flex w-5 justify-center">
              <StateIcon state={row.state} />
            </span>
          </li>
        ))}
      </ul>

      {done && (
        <div className="animate-in fade-in-0 flex justify-center">
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            {t("newLoadout")}
          </Link>
        </div>
      )}
    </div>
  );
}
