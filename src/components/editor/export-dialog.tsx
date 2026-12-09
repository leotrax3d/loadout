"use client";

import { CheckIcon, CodeIcon, CopyIcon, DownloadIcon, FileCodeIcon, LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { canonicalJson } from "@/core/config";
import { fullCommand, generateScript, scriptFileName, type ScriptAction } from "@/core/generators";
import { buildConfig } from "@/core/selection";
import { encodeShare } from "@/core/share";
import { computeWarnings } from "@/core/warnings";
import type { Locale } from "@/i18n/config";
import { oneLiners } from "@/lib/one-liner";
import { clientBaseUrl } from "@/lib/site-client";
import { useEditor } from "@/lib/store";
import { ScriptPreview } from "./script-preview";
import { SystemGlyph } from "./system-picker";

const ACTIONS: ScriptAction[] = ["install", "update", "uninstall"];

type ShortState = { json: string; status: "loading" | "error" } | { json: string; status: "done"; id: string };

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

function useCopied() {
  const [copied, setCopied] = useState<string | null>(null);
  return {
    copied,
    copy: async (key: string, text: string) => {
      await copyText(text);
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
    },
  };
}

export function ExportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("export");
  const tw = useTranslations("warnings");
  const tRoot = useTranslations();
  const locale = useLocale() as Locale;
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const [action, setAction] = useState<ScriptAction>("install");
  const [showPreview, setShowPreview] = useState(false);
  const [short, setShort] = useState<ShortState | null>(null);
  const { copied, copy } = useCopied();

  const base = clientBaseUrl();
  const built = useMemo(() => (system ? buildConfig(items, system, locale) : null), [items, system, locale]);
  const config = built?.config ?? null;
  const json = config ? canonicalJson(config) : "";
  const share = `${base}/#s=${encodeShare({ system: system ?? undefined, lang: locale, items })}`;

  const script = useMemo(() => {
    if (!config) return "";
    return generateScript(config, {
      date: new Date().toISOString().slice(0, 10),
      editUrl: share.length <= 8000 ? share : base,
      defaultAction: action,
    });
  }, [config, share, base, action]);

  // Create the short link as soon as the dialog opens (content-addressed, so repeating is harmless).
  const requested = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !json || requested.current === json) return;
    requested.current = json;
    setShort({ json, status: "loading" });
    fetch("/api/loadouts", { method: "POST", headers: { "content-type": "application/json" }, body: json })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { id: string };
        setShort((cur) => (cur?.json === json ? { json, status: "done", id: data.id } : cur));
      })
      .catch(() => {
        requested.current = null;
        setShort((cur) => (cur?.json === json ? { json, status: "error" } : cur));
      });
  }, [open, json]);

  if (!config || !system) return null;
  const isWindows = system === "windows";
  const shortDone = short?.json === json && short.status === "done" ? short : null;
  const shortError = short?.json === json && short.status === "error";
  const command = shortDone ? oneLiners(base, shortDone.id, system)[action] : null;
  const warnings = computeWarnings(config);

  const download = () => {
    const blob = new Blob([isWindows ? `﻿${script}` : script], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = scriptFileName(config);
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass max-h-[92vh] grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto p-6 sm:max-w-2xl">
        <div className="flex items-center gap-3 pr-8">
          <span className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-lg">
            <SystemGlyph system={system} />
          </span>
          <div className="min-w-0">
            <DialogTitle className="text-lg">{t("title")}</DialogTitle>
            <p className="text-muted-foreground text-sm">
              {t("appsFor", { count: config.items.length, system: tRoot(`systems.${system}.short`) })}
            </p>
          </div>
        </div>

        <Tabs value={action} onValueChange={(v) => setAction(v as ScriptAction)}>
          <TabsList aria-label={t("action")} className="w-full">
            {ACTIONS.map((a) => (
              <TabsTrigger key={a} value={a}>
                {t(`actions.${a}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Terminal */}
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_20px_40px_-20px_black]">
          <div className="flex items-center gap-1.5 border-b border-zinc-800 px-4 py-2.5">
            <span className="size-3 rounded-full bg-red-500/80" />
            <span className="size-3 rounded-full bg-yellow-500/80" />
            <span className="size-3 rounded-full bg-green-500/80" />
            <span className="ml-2 text-xs text-zinc-500">{isWindows ? "PowerShell" : "Terminal"}</span>
          </div>
          <div className="flex items-start gap-3 p-4">
            <code className="min-w-0 flex-1 font-mono text-sm leading-relaxed break-all">
              <span className="text-primary select-none">{isWindows ? "PS> " : "$ "}</span>
              {command ??
                (shortError ? (
                  <span className="text-zinc-400">{t("shortLinkError")}</span>
                ) : (
                  <span className="inline-flex items-center gap-2 text-zinc-500">
                    <Spinner />
                    {t("creating")}
                  </span>
                ))}
            </code>
            {command && (
              <Button size="sm" onClick={() => copy("cmd", command)} className="shrink-0">
                {copied === "cmd" ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
                <span aria-live="polite">{copied === "cmd" ? t("copied") : t("copy")}</span>
              </Button>
            )}
          </div>
        </div>
        <p className="text-muted-foreground -mt-2 text-xs">{isWindows ? t("hintWindows") : t("hintLinux")}</p>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Action icon={DownloadIcon} label={t("download")} onClick={download} />
          <Action
            icon={copied === "full" ? CheckIcon : CodeIcon}
            label={t("fullCommand")}
            onClick={() => copy("full", fullCommand(config, script, action))}
          />
          <Action icon={copied === "share" ? CheckIcon : LinkIcon} label={t("share")} onClick={() => copy("share", share)} />
          <Action icon={FileCodeIcon} label={t("preview")} active={showPreview} onClick={() => setShowPreview((v) => !v)} />
        </div>

        {showPreview && <ScriptPreview code={script} lang={isWindows ? "powershell" : "bash"} />}

        {(warnings.length > 0 || (built && built.unavailable.length > 0)) && (
          <ul className="text-muted-foreground space-y-1 text-xs">
            {built && built.unavailable.length > 0 && (
              <li className="text-destructive">
                {t("skipped")}: {built.unavailable.map((u) => u.name).join(", ")}
              </li>
            )}
            {warnings.map((w) => (
              <li key={w.id}>• {tw(w.id, w.values ?? {})}</li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Action({
  icon: Icon,
  label,
  onClick,
  active,
}: {
  icon: typeof DownloadIcon;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <Button variant={active ? "secondary" : "outline"} aria-pressed={active} onClick={onClick} className="h-auto flex-col gap-1.5 py-3">
      <Icon aria-hidden />
      {label}
    </Button>
  );
}
