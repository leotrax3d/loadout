import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LiveProgress } from "@/components/live-progress";
import { LIVE_SESSION_PATTERN } from "@/lib/live";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("live");
  return { title: `${t("title")} · Loadout`, robots: { index: false } };
}

export default async function LivePage({ params }: PageProps<"/live/[sid]">) {
  const { sid } = await params;
  if (!LIVE_SESSION_PATTERN.test(sid)) notFound();
  return <LiveProgress sid={sid} />;
}
