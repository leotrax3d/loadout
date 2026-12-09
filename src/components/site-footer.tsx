import { getTranslations } from "next-intl/server";
import { REPO_URL } from "@/lib/site";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  return (
    <footer className="text-muted-foreground border-t text-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 sm:flex-row sm:justify-between">
        <a href={REPO_URL} className="hover:text-foreground" rel="noopener noreferrer">
          {t("license")}
        </a>
        <span>{t("privacy")}</span>
      </div>
    </footer>
  );
}
