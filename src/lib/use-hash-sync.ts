"use client";

import { useEffect, useRef } from "react";
import { decodeShare, encodeShare } from "@/core/share";
import { useEditor } from "@/lib/store";

const PREFIX = "#s=";

/** Keeps the selection in the URL fragment: reload-safe and shareable, never sent to a server. */
export function useHashSync() {
  const replace = useEditor((s) => s.replace);
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const loaded = useRef(false);

  useEffect(() => {
    const read = () => {
      const hash = window.location.hash;
      if (hash.startsWith(PREFIX)) {
        const state = decodeShare(hash.slice(PREFIX.length));
        if (state) replace({ system: state.system ?? null, items: state.items });
      }
    };
    read();
    loaded.current = true;
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [replace]);

  useEffect(() => {
    if (!loaded.current) return;
    const url = new URL(window.location.href);
    url.hash = items.length || system ? `s=${encodeShare({ system: system ?? undefined, items })}` : "";
    if (url.href !== window.location.href) window.history.replaceState(null, "", url.href);
  }, [system, items]);
}

export function shareUrl(base: string, state: Parameters<typeof encodeShare>[0]): string {
  return `${base}/${PREFIX}${encodeShare(state)}`;
}
