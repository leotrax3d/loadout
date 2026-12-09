export const REPO_URL = "https://github.com/leotrax3d/loadout";

/** Public base URL without trailing slash. Configurable for custom domains. */
export function baseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_BASE_URL || "https://loadout-opal.vercel.app";
  return raw.replace(/\/+$/, "");
}
