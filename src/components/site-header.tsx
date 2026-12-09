import { PackageIcon } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { REPO_URL } from "@/lib/site";

export async function SiteHeader() {
  const t = await getTranslations("header");
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <PackageIcon className="size-5" aria-hidden />
          Loadout
        </Link>
        <nav className="flex items-center gap-1">
          <LocaleSwitcher />
          <ThemeToggle />
          <a
            href={REPO_URL}
            className="text-muted-foreground hover:text-foreground px-2 text-sm"
            rel="noopener noreferrer"
          >
            GitHub<span className="sr-only"> – {t("source")}</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
