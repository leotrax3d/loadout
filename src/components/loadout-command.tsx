"use client";

import { CheckIcon, CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Action = "install" | "update" | "uninstall";

/** Command field with install / update / uninstall tabs, for the loadout page. */
export function LoadoutCommand({ lines }: { lines: Record<Action, string> }) {
  const t = useTranslations("export");
  const [action, setAction] = useState<Action>("install");
  const [copied, setCopied] = useState(false);
  const command = lines[action];

  return (
    <div className="space-y-3">
      <Tabs value={action} onValueChange={(v) => setAction(v as Action)}>
        <TabsList className="w-full">
          {(["install", "update", "uninstall"] as const).map((a) => (
            <TabsTrigger key={a} value={a}>
              {t(`actions.${a}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div className="bg-muted/50 flex items-center gap-2 rounded-lg border py-2 pr-2 pl-4">
        <code key={action} className="animate-in fade-in-0 min-w-0 flex-1 font-mono text-sm leading-relaxed break-all">
          {command}
        </code>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={copied ? t("copied") : t("copy")}
          className="text-muted-foreground hover:text-foreground shrink-0"
          onClick={async () => {
            await navigator.clipboard.writeText(command).catch(() => {});
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? <CheckIcon aria-hidden className="animate-in zoom-in-50" /> : <CopyIcon aria-hidden />}
        </Button>
      </div>
    </div>
  );
}
