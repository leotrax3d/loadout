"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/** Small counter of created install links; hidden until there is one. */
export function SiteFooter() {
  const t = useTranslations("footer");
  const format = useFormatter();
  const [links, setLinks] = useState<number | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/stats", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { links?: number | null } | null) => setLinks(typeof d?.links === "number" ? d.links : null))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, []);

  return (
    <footer className="mx-auto w-full max-w-[88rem] px-4 pt-2 pb-28 sm:px-6 lg:pb-6">
      <p
        className={`text-muted-foreground text-xs tabular-nums transition-opacity duration-500 ${links ? "opacity-100" : "opacity-0"}`}
        aria-hidden={!links}
      >
        {t("links", { count: links ?? 0, formatted: format.number(links ?? 0) })}
      </p>
    </footer>
  );
}
