import { TEMPLATES } from "@/generated/templates";
import { GENERATOR_VERSION, normalizeConfig, type LoadoutConfig } from "../config";
import { SYSTEMS } from "../systems";
import { assertSafeConfig, bashQuote, commentSafe, type GeneratorOptions, type ScriptAction } from "./common";
import { SCRIPT_MESSAGES } from "./messages";

const SYSTEM_LABELS = {
  windows: "Windows",
  debian: "Debian/Ubuntu/Mint",
  fedora: "Fedora/RHEL",
  arch: "Arch/Manjaro/CachyOS",
} as const;

export function generateBash(
  input: LoadoutConfig,
  options: GeneratorOptions & { defaultAction?: ScriptAction },
): string {
  assertSafeConfig(input, options);
  const config = normalizeConfig(input);
  if (config.system === "windows") throw new Error("generateBash: Windows configs need generatePowerShell");
  const messages = SCRIPT_MESSAGES[config.lang];
  const items = config.items;
  const runtime = TEMPLATES["runtime.sh"];
  if (!runtime) throw new Error("runtime.sh template missing");

  const lines: string[] = [
    "#!/usr/bin/env bash",
    "#",
    `# Loadout ${GENERATOR_VERSION} – ${SYSTEM_LABELS[config.system]}`,
    `# Generated: ${options.date}`,
  ];
  if (options.editUrl) lines.push(`# Edit: ${commentSafe(options.editUrl)}`);
  lines.push(
    "#",
    "# Usage: bash loadout.sh [--update | --uninstall] [--dry-run] [--yes] [--no-live]",
    "#",
    "# Packages:",
    ...items.map((i) => `#   - ${commentSafe(i.name)} (${i.source}: ${i.pkg})`),
    "#",
    "# Review scripts from the internet before running them.",
    "",
    "set -euo pipefail",
    "",
    `LOADOUT_VERSION=${bashQuote(GENERATOR_VERSION)}`,
    `LOADOUT_SYSTEM=${bashQuote(config.system)}`,
    `LOADOUT_DEFAULT_ACTION=${bashQuote(options.defaultAction ?? "install")}`,
    `LOADOUT_SYSTEM_LABEL=${bashQuote(SYSTEM_LABELS[config.system])}`,
    `LOADOUT_LIVE_BASE=${bashQuote(options.live?.base ?? "")}`,
    `LOADOUT_ID=${bashQuote(options.live?.id ?? "")}`,
    `EXPECTED_OS_IDS=${bashQuote(SYSTEMS[config.system].osReleaseIds.join(" "))}`,
    "",
    "# Messages",
    ...Object.entries(messages)
      .filter(([key]) => runtime.includes(`M_${key}`))
      .map(([key, text]) => `M_${key}=${bashQuote(text)}`),
    "",
    "# Packages (validated against strict allow-lists before generation)",
    `PKG_NAME=(${items.map((i) => bashQuote(i.name)).join(" ")})`,
    `PKG_SOURCE=(${items.map((i) => bashQuote(i.source)).join(" ")})`,
    `PKG_ID=(${items.map((i) => bashQuote(i.pkg)).join(" ")})`,
    `PKG_REBOOT=(${items.map((i) => (i.reboot ? "1" : "0")).join(" ")})`,
    "",
  );
  return `${lines.join("\n")}\n${runtime}`;
}
