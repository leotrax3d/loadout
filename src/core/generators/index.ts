import type { LoadoutConfig } from "../config";
import { generateBash } from "./bash";
import type { GeneratorOptions, ScriptAction } from "./common";
import { generatePowerShell } from "./powershell";

export { generateBash, generatePowerShell };
export type { GeneratorOptions, ScriptAction };

export function generateScript(config: LoadoutConfig, options: GeneratorOptions & { defaultAction?: ScriptAction }) {
  return config.system === "windows" ? generatePowerShell(config, options) : generateBash(config, options);
}

export function scriptFileName(config: Pick<LoadoutConfig, "system">): string {
  return config.system === "windows" ? "loadout.ps1" : "loadout.sh";
}

const HEREDOC_END = "LOADOUT_SCRIPT_END";

/**
 * A self-contained command that can be pasted into a terminal – no server involved.
 */
export function fullCommand(config: LoadoutConfig, script: string, action: ScriptAction = "install"): string {
  if (config.system === "windows") {
    if (/^'@/m.test(script)) throw new Error("script contains here-string terminator");
    const param = action === "install" ? "" : ` -Action ${action === "update" ? "Update" : "Uninstall"}`;
    return `& ([scriptblock]::Create(@'\r\n${script}\r\n'@))${param}`;
  }
  if (script.split("\n").includes(HEREDOC_END)) throw new Error("script contains heredoc terminator");
  const flag = action === "install" ? "" : ` -s -- --${action}`;
  return `bash${flag} <<'${HEREDOC_END}'\n${script}\n${HEREDOC_END}`;
}
