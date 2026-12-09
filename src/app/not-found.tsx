import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";

export default async function LoadoutNotFound() {
  const t = await getTranslations("loadoutPage");
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">{t("notFound")}</h1>
      <p className="text-muted-foreground mt-3">{t("notFoundText")}</p>
      <Link href="/" className={buttonVariants({ className: "mt-6" })}>
        {t("toHome")}
      </Link>
    </div>
  );
}
