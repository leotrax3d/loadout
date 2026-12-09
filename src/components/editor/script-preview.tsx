"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

/** Lazily loads Shiki only when the preview is opened. */
export function ScriptPreview({ code, lang }: { code: string; lang: "bash" | "powershell" }) {
  const { resolvedTheme } = useTheme();
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
        import("shiki/core"),
        import("shiki/engine/javascript"),
      ]);
      const highlighter = await createHighlighterCore({
        themes: [import("@shikijs/themes/github-light"), import("@shikijs/themes/github-dark")],
        langs: [import("@shikijs/langs/shellscript"), import("@shikijs/langs/powershell")],
        engine: createJavaScriptRegexEngine(),
      });
      const out = highlighter.codeToHtml(code, {
        lang: lang === "bash" ? "shellscript" : "powershell",
        theme: resolvedTheme === "dark" ? "github-dark" : "github-light",
      });
      if (!cancelled) setHtml(out);
    })().catch(() => setHtml(null));
    return () => {
      cancelled = true;
    };
  }, [code, lang, resolvedTheme]);

  return (
    <div
      className="max-h-[50vh] overflow-auto rounded-lg border text-xs [&_pre]:p-3 [&_pre]:!bg-transparent"
      tabIndex={0}
      role="region"
      aria-label="Script"
    >
      {html ? (
        // Shiki escapes the code; the input is our own generated script.
        <div dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <pre className="p-3 font-mono whitespace-pre">{code}</pre>
      )}
    </div>
  );
}
