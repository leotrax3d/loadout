/** Base URL in the browser: the configured public URL, or the current origin as fallback. */
export function clientBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/+$/, "");
  if (configured) return configured;
  if (typeof window !== "undefined") return window.location.origin;
  return "https://loadout-opal.vercel.app";
}
