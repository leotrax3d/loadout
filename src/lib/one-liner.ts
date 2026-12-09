import type { ScriptAction } from "@/core/generators/common";
import type { SystemId } from "@/core/systems";

/** Short commands that fetch a stored loadout. */
export function oneLiners(base: string, id: string, system: SystemId): Record<ScriptAction, string> {
  if (system === "windows") {
    const url = `${base}/${id}.ps1`;
    return {
      install: `irm ${base}/${id} | iex`,
      update: `& ([scriptblock]::Create((irm ${url}))) -Action Update`,
      uninstall: `& ([scriptblock]::Create((irm ${url}))) -Action Uninstall`,
    };
  }
  const url = `${base}/${id}`;
  return {
    install: `curl -fsSL ${url} | bash`,
    update: `curl -fsSL ${url} | bash -s -- --update`,
    uninstall: `curl -fsSL ${url} | bash -s -- --uninstall`,
  };
}
