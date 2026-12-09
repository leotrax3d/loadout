"use client";

import { CheckIcon, CopyIcon, LinkIcon, PackageIcon, PackageSearchIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import type { LoadoutConfig } from "@/core/config";
import { parseImport } from "@/core/import";
import { selectionFromConfig, type SelectionItem } from "@/core/selection";
import { SYSTEM_IDS, type SystemId } from "@/core/systems";
import { useEditor } from "@/lib/store";
import { AppIcon } from "./app-icon";
import { SystemGlyph } from "./system-picker";

const LIST_COMMANDS: Record<SystemId, string> = {
  windows: "winget export -o loadout.json; Get-Content loadout.json | Set-Clipboard",
  debian: "apt-mark showmanual",
  fedora: "dnf repoquery --userinstalled --qf '%{name}\\n'",
  arch: "pacman -Qqe",
};
const FLATPAK_COMMAND = "flatpak list --app --columns=application";

function CopyLine({ text }: { text: string }) {
  const t = useTranslations("export");
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-1">
      <code className="text-muted-foreground min-w-0 flex-1 truncate font-mono text-xs">{text}</code>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label={t("copy")}
        className="text-muted-foreground hover:text-foreground"
        onClick={async () => {
          await navigator.clipboard.writeText(text).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }}
      >
        {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
      </Button>
    </div>
  );
}

type Remote = { id: string; state: "error" } | { id: string; state: "ok"; config: LoadoutConfig };

export function ImportDialog({
  open,
  onOpenChange,
  initialText = "",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialText?: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const replace = useEditor((s) => s.replace);
  const [text, setText] = useState(initialText);
  const [includeOther, setIncludeOther] = useState(false);
  const [remote, setRemote] = useState<Remote | null>(null);

  const result = useMemo(() => parseImport(text, system), [text, system]);
  const shortId = result.kind === "short" ? result.id : null;

  useEffect(() => {
    if (!shortId) return;
    const controller = new AbortController();
    fetch(`/api/loadouts/${shortId}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { config: LoadoutConfig };
        setRemote({ id: shortId, state: "ok", config: body.config });
      })
      .catch((e: unknown) => {
        if ((e as Error).name !== "AbortError") setRemote({ id: shortId, state: "error" });
      });
    return () => controller.abort();
  }, [shortId]);

  // What applying would do: target system and items.
  const preview = useMemo((): { system: SystemId | null; items: SelectionItem[]; other: number; mode: "replace" | "merge" } | null => {
    if (result.kind === "share") return { system: result.system ?? system, items: result.items, other: 0, mode: "replace" };
    if (result.kind === "short") {
      if (remote?.id !== result.id || remote.state !== "ok") return null;
      return { system: remote.config.system, items: selectionFromConfig(remote.config), other: 0, mode: "replace" };
    }
    if (result.kind === "list") {
      return {
        system: result.system,
        items: includeOther ? [...result.matched, ...result.other] : result.matched,
        other: result.other.length,
        mode: "merge",
      };
    }
    return null;
  }, [result, remote, includeOther, system]);

  const apply = () => {
    if (!preview?.system) return;
    let next = preview.items;
    if (preview.mode === "merge" && preview.system === system) {
      const seen = new Set(items.map((i) => i.key));
      next = [...items, ...preview.items.filter((i) => !seen.has(i.key))];
    }
    replace({ system: preview.system, items: next });
    toast.success(t("import.done", { count: preview.items.length }));
    onOpenChange(false);
    setText("");
  };

  const loading = result.kind === "short" && (!remote || remote.id !== result.id);
  const failed = result.kind === "short" && remote?.id === result.id && remote.state === "error";
  const isLink = result.kind === "short" || result.kind === "share";
  const shownCommands = system ? [system] : SYSTEM_IDS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] gap-4 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("import.title")}</DialogTitle>
        </DialogHeader>

        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("import.placeholder")}
          aria-label={t("import.placeholder")}
          spellCheck={false}
          autoFocus
          className="field-sizing-fixed h-36 resize-none font-mono text-xs"
        />

        {/* Live preview of what was recognised */}
        <div className="min-h-9" aria-live="polite">
          {result.kind === "empty" ? (
            <div className="space-y-1.5">
              <p className="text-muted-foreground text-xs font-medium">{t("import.howto")}</p>
              {shownCommands.map((s) => (
                <div key={s} className="flex items-center gap-2">
                  <SystemGlyph system={s} className="text-muted-foreground size-3.5" />
                  <div className="min-w-0 flex-1">
                    <CopyLine text={LIST_COMMANDS[s]} />
                  </div>
                </div>
              ))}
              {system !== "windows" && (
                <div className="flex items-center gap-2">
                  <PackageIcon className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <CopyLine text={FLATPAK_COMMAND} />
                  </div>
                </div>
              )}
            </div>
          ) : loading ? (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Spinner /> {t("import.loading")}
            </p>
          ) : failed ? (
            <p className="text-destructive text-sm">{t("import.expired")}</p>
          ) : preview && preview.items.length + preview.other > 0 ? (
            <div className="animate-in fade-in-0 space-y-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                {preview.system && (
                  <span className="flex items-center gap-1.5 font-medium">
                    <SystemGlyph system={preview.system} />
                    {t(`systems.${preview.system}.short`)}
                  </span>
                )}
                {isLink ? (
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <LinkIcon className="size-3.5" aria-hidden />
                    {t("export.apps", { count: preview.items.length })}
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    {t("import.found", { count: result.kind === "list" ? result.matched.length : 0 })}
                  </span>
                )}
              </div>
              {preview.items.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {preview.items
                    .filter((i) => i.app)
                    .slice(0, 24)
                    .map((i) => (
                      <AppIcon key={i.key} appId={i.app} name={i.name} className="size-6" />
                    ))}
                </div>
              )}
              {preview.other > 0 && (
                <label className="text-muted-foreground flex items-center gap-2 text-sm">
                  <Checkbox checked={includeOther} onCheckedChange={(v) => setIncludeOther(v === true)} />
                  {t("import.other", { count: preview.other })} · {t("import.includeOther")}
                </label>
              )}
              {!preview.system && <p className="text-destructive text-sm">{t("import.chooseSystem")}</p>}
            </div>
          ) : (
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <PackageSearchIcon className="size-4" aria-hidden />
              {t("import.nothing")}
            </p>
          )}
        </div>

        <DialogFooter>
          <Button disabled={!preview?.system || preview.items.length === 0} onClick={apply} lang={locale}>
            {t("import.apply")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
