export const SYSTEM_IDS = ["windows", "debian", "fedora", "arch"] as const;
export type SystemId = (typeof SYSTEM_IDS)[number];

export const SOURCE_IDS = [
  "winget",
  "choco",
  "scoop",
  "apt",
  "dnf",
  "pacman",
  "aur",
  "flatpak",
  "snap",
  "brew",
] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export type Shell = "powershell" | "bash";

export interface SystemInfo {
  id: SystemId;
  shell: Shell;
  /** Package sources in default priority order. */
  sources: readonly SourceId[];
  /** Matches against ID / ID_LIKE from /etc/os-release (Linux only). */
  osReleaseIds: readonly string[];
}

export const SYSTEMS: Record<SystemId, SystemInfo> = {
  windows: { id: "windows", shell: "powershell", sources: ["winget", "choco", "scoop"], osReleaseIds: [] },
  debian: {
    id: "debian",
    shell: "bash",
    sources: ["apt", "flatpak", "snap", "brew"],
    osReleaseIds: ["debian", "ubuntu", "linuxmint", "pop", "elementary", "zorin", "raspbian", "kali"],
  },
  fedora: {
    id: "fedora",
    shell: "bash",
    sources: ["dnf", "flatpak", "snap", "brew"],
    osReleaseIds: ["fedora", "rhel", "centos", "rocky", "almalinux", "nobara"],
  },
  arch: {
    id: "arch",
    shell: "bash",
    sources: ["pacman", "aur", "flatpak", "brew"],
    osReleaseIds: ["arch", "manjaro", "cachyos", "endeavouros", "garuda", "artix"],
  },
};

/**
 * Sources that are usable on a system but not part of the default priority list
 * (only chosen when explicitly selected, e.g. Snap on Arch).
 */
export const EXTRA_SOURCES: Partial<Record<SystemId, readonly SourceId[]>> = {
  arch: ["snap"],
};

export function sourcesFor(system: SystemId): readonly SourceId[] {
  return [...SYSTEMS[system].sources, ...(EXTRA_SOURCES[system] ?? [])];
}

export function isSystemId(v: unknown): v is SystemId {
  return typeof v === "string" && (SYSTEM_IDS as readonly string[]).includes(v);
}

export function isSourceId(v: unknown): v is SourceId {
  return typeof v === "string" && (SOURCE_IDS as readonly string[]).includes(v);
}

export const SOURCE_LABELS: Record<SourceId, string> = {
  winget: "winget",
  choco: "Chocolatey",
  scoop: "Scoop",
  apt: "apt",
  dnf: "dnf",
  pacman: "pacman",
  aur: "AUR",
  flatpak: "Flatpak",
  snap: "Snap",
  brew: "Homebrew",
};

export const SOURCE_SHORT: Record<SourceId, string> = {
  winget: "winget",
  choco: "choco",
  scoop: "scoop",
  apt: "apt",
  dnf: "dnf",
  pacman: "pacman",
  aur: "aur",
  flatpak: "flatpak",
  snap: "snap",
  brew: "brew",
};
