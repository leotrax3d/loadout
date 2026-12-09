import { PencilIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { AppIcon } from "@/components/editor/app-icon";
import { SystemGlyph } from "@/components/editor/system-picker";
import { LoadoutCommand } from "@/components/loadout-command";
import { LoadoutScript } from "@/components/loadout-script";
import { buttonVariants } from "@/components/ui/button";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { generateScript } from "@/core/generators";
import { selectionFromConfig } from "@/core/selection";
import { encodeShare } from "@/core/share";
import { SHORT_ID_PATTERN } from "@/core/shortid";
import { SOURCE_LABELS } from "@/core/systems";
import { computeWarnings } from "@/core/warnings";
import { expiresAt, loadLoadout } from "@/lib/loadouts";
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
  const locale = await getLocale();
  const { config } = record;
  const base = baseUrl();
  const isWindows = config.system === "windows";
  const script = generateScript(config, {
    date: record.created,
    editUrl: `${base}/${id}`,
    selfUrl: isWindows ? `${base}/${id}.ps1` : undefined,
  });
  const editHref = `/#s=${encodeShare({ system: config.system, lang: config.lang, items: selectionFromConfig(config) })}`;
  const expires = new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(expiresAt(record));
  const warnings = computeWarnings(config).filter((w) => w.id !== "admin");

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 pt-4 pb-16 sm:px-6">
      <header className="animate-in fade-in-0 slide-in-from-bottom-1 flex flex-wrap items-center gap-4 duration-300">
        <div className="bg-primary text-primary-foreground flex size-12 items-center justify-center rounded-xl">
          <SystemGlyph system={config.system} className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            {t("export.appsFor", { count: config.items.length, system: t(`systems.${config.system}.name`) })}
          </h1>
          <p className="text-muted-foreground text-sm">{t("loadoutPage.expires", { date: expires })}</p>
        </div>
        <Link href={editHref} className={buttonVariants({ variant: "outline" })}>
          <PencilIcon aria-hidden />
          {t("common.edit")}
        </Link>
      </header>

      <LoadoutCommand lines={oneLiners(base, id, config.system)} />

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {config.items.map((item, i) => (
          <li
            key={`${item.source}:${item.pkg}`}
            className="animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-both duration-300"
            style={{ animationDelay: `${Math.min(i, 20) * 12}ms` }}
          >
            <Item variant="outline" size="sm">
              <ItemMedia>
                <AppIcon appId={item.app} name={item.name} className="size-8" />
              </ItemMedia>
              <ItemContent className="min-w-0">
                <ItemTitle className="w-full truncate font-semibold">{item.name}</ItemTitle>
                <ItemDescription className="truncate font-mono text-xs">
                  {SOURCE_LABELS[item.source]} · {item.pkg}
                </ItemDescription>
              </ItemContent>
            </Item>
          </li>
        ))}
      </ul>

      {warnings.length > 0 && (
        <ul className="text-muted-foreground space-y-1 text-xs">
          {warnings.map((w) => (
            <li key={w.id}>• {t(`warnings.${w.id}`, w.values ?? {})}</li>
          ))}
        </ul>
      )}

      <LoadoutScript script={script} lang={isWindows ? "powershell" : "bash"} />
    </div>
  );
}
