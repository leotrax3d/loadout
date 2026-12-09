import type { LoadoutConfig } from "./config";
import type { SourceId } from "./systems";

export type WarningId =
  | "admin"
  | "reboot"
  | "bootstrap"
  | "snapArch"
  | "aur"
  | "scoopAdmin"
  | "pacmanUpgrade"
  | "brewNonRoot";

export interface LoadoutWarning {
  id: WarningId;
  /** Values for message placeholders (package manager names, app names). */
  values?: Record<string, string>;
}

const BOOTSTRAPPABLE: Partial<Record<SourceId, string>> = {
  choco: "Chocolatey",
  scoop: "Scoop",
  flatpak: "Flatpak + Flathub",
  snap: "snapd",
  brew: "Homebrew",
  aur: "paru (AUR helper)",
};

export function computeWarnings(config: LoadoutConfig): LoadoutWarning[] {
  const sources = new Set(config.items.map((i) => i.source));
  const out: LoadoutWarning[] = [];
  const nonUserSources = [...sources].filter((s) => s !== "scoop" && s !== "brew");
  if (nonUserSources.length > 0) out.push({ id: "admin" });

  const reboot = config.items.filter((i) => i.reboot).map((i) => i.name);
  if (reboot.length) out.push({ id: "reboot", values: { apps: reboot.join(", ") } });

  const managers = [...sources].map((s) => BOOTSTRAPPABLE[s]).filter(Boolean) as string[];
  if (config.system === "arch" && sources.has("snap") && !sources.has("aur")) managers.push(BOOTSTRAPPABLE.aur!);
  if (managers.length) out.push({ id: "bootstrap", values: { managers: managers.join(", ") } });

  if (config.system === "arch" && sources.has("snap")) out.push({ id: "snapArch" });
  if (sources.has("aur")) out.push({ id: "aur" });
  if (config.system === "windows" && sources.has("scoop")) out.push({ id: "scoopAdmin" });
  if (config.system === "arch" && (sources.has("pacman") || sources.has("aur"))) out.push({ id: "pacmanUpgrade" });
  if (sources.has("brew") || sources.has("aur")) out.push({ id: "brewNonRoot" });
  return out;
}
