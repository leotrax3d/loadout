"use client";

import { DownloadIcon, Link2Icon, LoaderCircleIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { canonicalJson } from "@/core/config";
import { fullCommand, generateScript, scriptFileName, type ScriptAction } from "@/core/generators";
import { buildConfig } from "@/core/selection";
import { encodeShare } from "@/core/share";
import { computeWarnings } from "@/core/warnings";
import type { Locale } from "@/i18n/config";
import { oneLiners } from "@/lib/one-liner";
import { clientBaseUrl } from "@/lib/site-client";
import { useEditor } from "@/lib/store";
import { CommandBox, CopyButton } from "./copy-button";
import { ScriptPreview } from "./script-preview";
import { WarningsList } from "./warnings-list";

const ACTIONS: ScriptAction[] = ["install", "update", "uninstall"];

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

type ShortState = { status: "idle" | "loading" | "error" } | { status: "done"; id: string; json: string };

export function ExportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("export");
  const tc = useTranslations("cart");
  const tRoot = useTranslations();
  const locale = useLocale() as Locale;
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const [action, setAction] = useState<ScriptAction>("install");
  const [showPreview, setShowPreview] = useState(false);
  const [short, setShort] = useState<ShortState>({ status: "idle" });

  const base = clientBaseUrl();
  const built = useMemo(() => (system ? buildConfig(items, system, locale) : null), [items, system, locale]);
  const config = built?.config ?? null;
  const share = `${base}/#s=${encodeShare({ system: system ?? undefined, lang: locale, items })}`;

  const script = useMemo(() => {
    if (!config) return "";
    const editUrl = share.length <= 8000 ? share : base;
    return generateScript(config, { date: today(), editUrl, defaultAction: action });
  }, [config, share, base, action]);

  if (!config || !system) return null;
  const isWindows = system === "windows";
  const json = canonicalJson(config);
  const shortForThis = short.status === "done" && short.json === json ? short : null;

  const createShort = async () => {
    setShort({ status: "loading" });
    try {
      const res = await fetch("/api/loadouts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: json,
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { id: string };
      setShort({ status: "done", id: data.id, json });
    } catch {
      setShort({ status: "error" });
    }
  };

  const download = () => {
    const content = isWindows ? `﻿${script}` : script;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = scriptFileName(config);
    a.click();
    URL.revokeObjectURL(url);
  };

  const fileRun = isWindows
    ? `powershell -ExecutionPolicy Bypass -File .\\loadout.ps1${action === "install" ? "" : ` -Action ${action === "update" ? "Update" : "Uninstall"}`}`
    : `bash loadout.sh${action === "install" ? "" : ` --${action}`}`;
  const dryFlag = isWindows ? "-DryRun" : "--dry-run";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>

        <fieldset className="flex flex-wrap items-center gap-2">
          <legend className="sr-only">{t("action")}</legend>
          <span className="text-muted-foreground text-sm">{t("action")}:</span>
          {ACTIONS.map((a) => (
            <Button
              key={a}
              size="sm"
              variant={action === a ? "default" : "outline"}
              aria-pressed={action === a}
              onClick={() => setAction(a)}
            >
              {t(`actions.${a}`)}
            </Button>
          ))}
        </fieldset>

        {built && built.unavailable.length > 0 && (
          <p className="text-destructive text-sm">
            {tc("unavailableHint", { system: tRoot(`systems.${system}.name`) })} {built.unavailable.map((u) => u.name).join(", ")}
          </p>
        )}

        <Tabs defaultValue="oneliner">
          <TabsList className="w-full flex-wrap">
            <TabsTrigger value="oneliner">{t("tabOneLiner")}</TabsTrigger>
            <TabsTrigger value="command">{t("tabCommand")}</TabsTrigger>
            <TabsTrigger value="file">{t("tabFile")}</TabsTrigger>
            <TabsTrigger value="share">{t("tabShare")}</TabsTrigger>
          </TabsList>

          <TabsContent value="oneliner" className="space-y-3 pt-3">
            <p className="text-muted-foreground text-sm">{t("oneLinerIntro", { host: new URL(base).host })}</p>
            {shortForThis ? (
              <>
                <p className="text-sm">
                  {t("runIn")} {isWindows ? t("runInWindows") : t("runInLinux")}
                </p>
                <CommandBox text={oneLiners(base, shortForThis.id, system)[action]} />
                <p className="text-muted-foreground text-xs">{t("dryRunHint", { flag: dryFlag })}</p>
              </>
            ) : (
              <div className="space-y-2">
                <Button onClick={createShort} disabled={short.status === "loading"}>
                  {short.status === "loading" ? (
                    <LoaderCircleIcon className="animate-spin" aria-hidden />
                  ) : (
                    <Link2Icon aria-hidden />
                  )}
                  {short.status === "loading" ? t("creating") : t("createShortLink")}
                </Button>
                {short.status === "error" && (
                  <p role="alert" className="text-destructive text-sm">
                    {t("shortLinkError")}
                  </p>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="command" className="space-y-3 pt-3">
            <p className="text-muted-foreground text-sm">
              {t("commandIntro", { shell: isWindows ? "PowerShell" : "bash" })}
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground text-xs">{t("lines", { count: script.split("\n").length })}</span>
              <CopyButton text={fullCommand(config, script, action)} />
            </div>
          </TabsContent>

          <TabsContent value="file" className="space-y-3 pt-3">
            <p className="text-muted-foreground text-sm">{t("fileIntro")}</p>
            <Button onClick={download}>
              <DownloadIcon aria-hidden />
              {t("download", { file: scriptFileName(config) })}
            </Button>
            <CommandBox text={fileRun} />
          </TabsContent>

          <TabsContent value="share" className="space-y-3 pt-3">
            <p className="text-muted-foreground text-sm">{t("shareIntro")}</p>
            <CommandBox text={share} />
          </TabsContent>
        </Tabs>

        <WarningsList warnings={computeWarnings(config)} />

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-muted-foreground text-xs">{t("reviewHint")}</p>
            <Button variant="ghost" size="sm" onClick={() => setShowPreview((v) => !v)} aria-expanded={showPreview}>
              {showPreview ? t("hidePreview") : t("preview")}
            </Button>
          </div>
          {showPreview && <ScriptPreview code={script} lang={isWindows ? "powershell" : "bash"} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}
