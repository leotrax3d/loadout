import { PencilIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AppIcon } from "@/components/editor/app-icon";
import { CommandBox } from "@/components/editor/copy-button";
import { LoadoutScript } from "@/components/loadout-script";
import { StaticWarnings } from "@/components/static-warnings";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { getApp } from "@/core/catalog";
import { generateScript } from "@/core/generators";
import { selectionFromConfig } from "@/core/selection";
import { encodeShare } from "@/core/share";
import { SHORT_ID_PATTERN } from "@/core/shortid";
import { SOURCE_LABELS } from "@/core/systems";
import { computeWarnings } from "@/core/warnings";
import { loadLoadout } from "@/lib/loadouts";
import { oneLiners } from "@/lib/one-liner";
import { baseUrl } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/l/[id]">): Promise<Metadata> {
  const { id } = await params;
  const t = await getTranslations("loadoutPage");
  return { title: `${t("title", { id })} · Loadout`, robots: { index: false } };
}

export default async function LoadoutPage({ params }: PageProps<"/l/[id]">) {
  const { id } = await params;
  if (!SHORT_ID_PATTERN.test(id)) notFound();
  const record = await loadLoadout(id).catch(() => null);
  if (!record) notFound();

  const t = await getTranslations();
  const { config } = record;
  const base = baseUrl();
  const lines = oneLiners(base, id, config.system);
  const script = generateScript(config, { date: record.created, editUrl: `${base}/${id}`, selfUrl: config.system === "windows" ? `${base}/${id}.ps1` : undefined });
  const editHref = `/#s=${encodeShare({ system: config.system, lang: config.lang, items: selectionFromConfig(config) })}`;
  const isWindows = config.system === "windows";

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("loadoutPage.title", { id })}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("loadoutPage.for", { system: t(`systems.${config.system}.name`) })} ·{" "}
            {t("loadoutPage.created", { date: record.created })}
          </p>
        </div>
        <Link href={editHref} className={buttonVariants({ variant: "default" })}>
          <PencilIcon aria-hidden />
          {t("common.edit")}
        </Link>
      </header>

      <section aria-labelledby="oneliner" className="space-y-3">
        <h2 id="oneliner" className="text-lg font-semibold">
          {t("loadoutPage.oneLiner")}
        </h2>
        <p className="text-muted-foreground text-sm">
          {t("export.runIn")} {isWindows ? t("export.runInWindows") : t("export.runInLinux")}
        </p>
        <div className="space-y-2">
          {(["install", "update", "uninstall"] as const).map((a) => (
            <div key={a}>
              <p className="mb-1 text-xs font-medium">{t(`export.actions.${a}`)}</p>
              <CommandBox text={lines[a]} />
            </div>
          ))}
        </div>
        <p className="text-muted-foreground text-xs">{t("export.dryRunHint", { flag: isWindows ? "-DryRun" : "--dry-run" })}</p>
      </section>

      <section aria-labelledby="packages" className="space-y-3">
        <h2 id="packages" className="text-lg font-semibold">
          {t("loadoutPage.packages")} <Badge variant="secondary">{config.items.length}</Badge>
        </h2>
        <ul className="divide-y rounded-xl border">
          {config.items.map((item) => (
            <li key={`${item.source}:${item.pkg}`} className="flex items-center gap-3 p-3">
              <AppIcon icon={item.app ? getApp(item.app)?.icon : undefined} name={item.name} className="size-6 text-xs" />
              <span className="flex-1 font-medium">{item.name}</span>
              <code className="text-muted-foreground hidden font-mono text-xs sm:inline">{item.pkg}</code>
              <Badge variant="outline">{SOURCE_LABELS[item.source]}</Badge>
            </li>
          ))}
        </ul>
      </section>

      <StaticWarnings warnings={computeWarnings(config)} />

      <LoadoutScript script={script} lang={isWindows ? "powershell" : "bash"} />
    </div>
  );
}
