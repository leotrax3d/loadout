import type { LoadoutConfig } from "../config";
import { loadoutConfigSchema } from "../config";
import { isValidName, isValidPackageId } from "../validate";

export type ScriptAction = "install" | "update" | "uninstall";

export interface GeneratorOptions {
  /** Date shown in the header (YYYY-MM-DD). Passed in so output stays deterministic. */
  date: string;
  /** URL to edit this loadout in the web UI. */
  editUrl?: string;
  /** URL the script can be downloaded from again (used to restart elevated on Windows). */
  selfUrl?: string;
  /** Live progress: the script reports to {base}/api/live/<session> (short links only). */
  live?: { base: string; id: string };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Strict: URLs end up in comments and (PowerShell) single-quoted strings.
const URL_RE = /^https?:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[A-Za-z0-9._~\/#?=&%+$-]*)?$/;

export function isSafeUrl(url: string | undefined): url is string {
  return typeof url === "string" && url.length <= 8000 && URL_RE.test(url);
}

/**
 * Re-validates the full config right before code generation (defence in depth:
 * configs may come from shared links or storage) and throws on anything unsafe.
 */
export function assertSafeConfig(config: LoadoutConfig, options: GeneratorOptions): void {
  loadoutConfigSchema.parse(config);
  for (const item of config.items) {
    if (!isValidPackageId(item.source, item.pkg)) throw new Error(`unsafe package id: ${item.source}`);
    if (!isValidName(item.name)) throw new Error("unsafe display name");
  }
  if (!DATE_RE.test(options.date)) throw new Error("invalid date");
  if (options.editUrl !== undefined && !isSafeUrl(options.editUrl)) throw new Error("unsafe edit url");
  if (options.selfUrl !== undefined && !isSafeUrl(options.selfUrl)) throw new Error("unsafe self url");
  if (options.live && (!isSafeUrl(options.live.base) || /[/#?]$/.test(options.live.base) || !/^[0-9A-Za-z]{8,12}$/.test(options.live.id)))
    throw new Error("unsafe live options");
}

/** Bash single-quoted literal. */
export function bashQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** PowerShell single-quoted literal (PowerShell also treats typographic single quotes as delimiters). */
export function psQuote(value: string): string {
  return `'${value.replace(/['\u2018\u2019\u201A\u201B]/g, (m) => m + m)}'`;
}

export function commentSafe(value: string): string {
  return value.replace(/[\r\n\u2028\u2029]/g, " ").replace(/#>/g, "# >");
}
