import { getTranslations } from "next-intl/server";

export default async function HomePage() {
  const t = await getTranslations("home");
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("headline")}</h1>
      <p className="text-muted-foreground mt-4 max-w-2xl text-lg">{t("lead")}</p>
      <p className="text-muted-foreground mt-8 text-sm">{t("comingSoon")}</p>
    </section>
  );
}
