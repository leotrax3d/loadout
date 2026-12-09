import { TEMPLATES } from "@/generated/templates";
import { GENERATOR_VERSION, normalizeConfig, type LoadoutConfig } from "../config";
import { assertSafeConfig, commentSafe, psQuote, type GeneratorOptions, type ScriptAction } from "./common";
import { SCRIPT_MESSAGES } from "./messages";

const ACTION_PARAM: Record<ScriptAction, string> = { install: "Install", update: "Update", uninstall: "Uninstall" };

export function generatePowerShell(
  input: LoadoutConfig,
  options: GeneratorOptions & { defaultAction?: ScriptAction },
): string {
  assertSafeConfig(input, options);
  const config = normalizeConfig(input);
  if (config.system !== "windows") throw new Error("generatePowerShell: only Windows configs");
  const messages = SCRIPT_MESSAGES[config.lang];
  const runtime = TEMPLATES["runtime.ps1"];
  if (!runtime) throw new Error("runtime.ps1 template missing");
  const defaultAction = ACTION_PARAM[options.defaultAction ?? "install"];

  const lines: string[] = [
    "<#",
    `  Loadout ${GENERATOR_VERSION} – Windows`,
    `  Generated: ${options.date}`,
  ];
  if (options.editUrl) lines.push(`  Edit: ${commentSafe(options.editUrl)}`);
  lines.push(
    "",
    "  Usage: .\\loadout.ps1 [-Action Install|Update|Uninstall] [-DryRun] [-NoLive]",
    "",
    "  Packages:",
    ...config.items.map((i) => `    - ${commentSafe(i.name)} (${i.source}: ${i.pkg})`),
    "",
    "  Review scripts from the internet before running them.",
    "#>",
    "[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidUsingWriteHost', '', Justification = 'Interactive installer output')]",
    "[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSAvoidUsingInvokeExpression', '', Justification = 'Official package manager installers')]",
    "[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSUseShouldProcessForStateChangingFunctions', '', Justification = '-DryRun is provided')]",
    "[Diagnostics.CodeAnalysis.SuppressMessageAttribute('PSReviewUnusedParameter', '', Justification = 'Parameters are read by the runtime')]",
    "[CmdletBinding()]",
    "param(",
    "    [ValidateSet('Install', 'Update', 'Uninstall')]",
    `    [string]$Action = ${psQuote(defaultAction)},`,
    "    [switch]$DryRun,",
    "    [switch]$NoLive,",
    "    # Internal parameters used when restarting as administrator",
    "    [switch]$OnlyElevated,",
    "    [int]$Offset = 0,",
    "    [int]$Total = 0,",
    "    [string]$ResultFile = '',",
    "    [string]$LogPath = '',",
    "    [string]$LiveUrl = ''",
    ")",
    "",
    `$LoadoutVersion = ${psQuote(GENERATOR_VERSION)}`,
    `$LoadoutSelfUrl = ${psQuote(options.selfUrl ?? "")}`,
    `$LoadoutLiveBase = ${psQuote(options.live?.base ?? "")}`,
    `$LoadoutId = ${psQuote(options.live?.id ?? "")}`,
    "",
    "$M = @{",
    ...Object.entries(messages)
      .filter(([key]) => runtime.includes(`$M.${key}`))
      .map(([key, text]) => `    ${key} = ${psQuote(text)}`),
    "}",
    "",
    "# Packages (validated against strict allow-lists before generation)",
    "$Packages = @(",
    ...config.items.map(
      (i, idx) =>
        `    [pscustomobject]@{ Name = ${psQuote(i.name)}; Source = ${psQuote(i.source)}; Id = ${psQuote(i.pkg)}; Reboot = ${i.reboot ? "$true" : "$false"} }${idx < config.items.length - 1 ? "," : ""}`,
    ),
    ")",
    "",
  );
  return `${lines.join("\r\n")}\r\n${runtime.replace(/\r?\n/g, "\r\n")}`;
}
