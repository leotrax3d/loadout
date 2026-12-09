import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { siGithub } from "simple-icons";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { REPO_URL } from "@/lib/site";

export async function SiteHeader() {
  const t = await getTranslations("header");
  return (
    <header>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="bg-foreground text-background flex size-8 items-center justify-center rounded-md font-mono text-sm">
            &gt;_
          </span>
          Loadout
        </Link>
        <nav className="flex items-center gap-1">
          <LocaleSwitcher />
          <ThemeToggle />
          <a
            href={REPO_URL}
            className="text-muted-foreground hover:text-foreground hover:bg-accent flex size-9 items-center justify-center rounded-lg"
            rel="noopener noreferrer"
            aria-label={t("source")}
          >
            <svg viewBox="0 0 24 24" className="size-4.5 fill-current" aria-hidden>
              <path d={siGithub.path} />
            </svg>
          </a>
        </nav>
      </div>
    </header>
  );
}
