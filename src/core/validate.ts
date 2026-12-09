import type { SourceId } from "./systems";

/**
 * Strict allow-lists for package identifiers. Anything that does not match is
 * rejected before it can reach a generated script. All patterns are anchored,
 * ASCII-only and forbid leading dashes (option injection) and whitespace.
 */
export const SCOOP_BUCKETS = ["main", "extras", "versions", "nerd-fonts", "games", "java", "nonportable"] as const;

const SCOOP_BUCKET_RE = SCOOP_BUCKETS.join("|");

export const ID_PATTERNS: Record<SourceId, RegExp> = {
  // e.g. Mozilla.Firefox, 7zip.7zip, Notepad++.Notepad++, Microsoft.VisualStudioCode
  winget: /^[A-Za-z0-9][A-Za-z0-9+_-]*(\.[A-Za-z0-9+_-]+)+$/,
  // e.g. firefox, vscode, notepadplusplus.install
  choco: /^[A-Za-z0-9][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)*$/,
  // bucket/app, bucket from allow-list
  scoop: new RegExp(`^(${SCOOP_BUCKET_RE})/[A-Za-z0-9][A-Za-z0-9_-]*(\\.[A-Za-z0-9_-]+)*$`),
  // Debian policy: lowercase, digits, + - .
  apt: /^[a-z0-9][a-z0-9+.-]+$/,
  dnf: /^[A-Za-z0-9][A-Za-z0-9+_.-]*$/,
  pacman: /^[a-z0-9@_+][a-z0-9@._+-]*$/,
  aur: /^[a-z0-9@_+][a-z0-9@._+-]*$/,
  // Reverse DNS app id with at least three parts
  flatpak: /^[A-Za-z][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+){2,}$/,
  // snap name, optional ":classic" suffix for classic confinement
  snap: /^[a-z0-9](-?[a-z0-9])*(:classic)?$/,
  // formula names such as python@3.12, node, gcc
  brew: /^[a-z0-9][a-z0-9@._+-]*$/,
};

const MAX_ID_LENGTH = 128;

export function isValidPackageId(source: SourceId, id: unknown): id is string {
  return (
    typeof id === "string" &&
    id.length > 0 &&
    id.length <= MAX_ID_LENGTH &&
    !id.includes("..") &&
    ID_PATTERNS[source].test(id)
  );
}

/**
 * Display names end up inside quoted string literals. We still restrict them
 * to letters, digits and a few harmless punctuation characters (no quotes of
 * any kind – PowerShell also treats typographic quotes as string delimiters –
 * no `$`, backticks, backslashes, control or bidi characters).
 */
export const NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .+#&()_,:/-]{0,63}$/u;

export function isValidName(name: unknown): name is string {
  return typeof name === "string" && NAME_PATTERN.test(name) && name === name.normalize("NFC");
}

/** Make an arbitrary upstream name safe for display in a script, or return a fallback. */
export function sanitizeName(name: string, fallback: string): string {
  const cleaned = name
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} .+#&()_,:/-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 64)
    .trim();
  return isValidName(cleaned) ? cleaned : fallback;
}

export const APP_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
