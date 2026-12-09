/**
 * Writes example scripts to samples/ for linting (ShellCheck, PSScriptAnalyzer)
 * and dry-run tests in CI. Usage: npm run samples
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { LoadoutConfig } from "../src/core/config";
import { generateScript, scriptFileName } from "../src/core/generators";

const out = join(import.meta.dirname, "..", "samples");
mkdirSync(out, { recursive: true });

export const SAMPLE_CONFIGS: Record<string, LoadoutConfig> = {
  windows: {
    v: 1,
    system: "windows",
    lang: "en",
    items: [
      { source: "winget", pkg: "Mozilla.Firefox", name: "Firefox", app: "firefox" },
      { source: "winget", pkg: "7zip.7zip", name: "7-Zip", app: "7zip" },
      { source: "choco", pkg: "vlc", name: "VLC", app: "vlc" },
      { source: "scoop", pkg: "main/git", name: "Git", app: "git" },
      { source: "scoop", pkg: "extras/vscode", name: "Visual Studio Code", app: "vscode" },
      { source: "winget", pkg: "Microsoft.WSL", name: "WSL", app: "wsl", reboot: true },
    ],
  },
  debian: {
    v: 1,
    system: "debian",
    lang: "de",
    items: [
      { source: "apt", pkg: "git", name: "Git", app: "git" },
      { source: "apt", pkg: "vlc", name: "VLC", app: "vlc" },
      { source: "flatpak", pkg: "org.mozilla.firefox", name: "Firefox", app: "firefox" },
      { source: "snap", pkg: "code:classic", name: "Visual Studio Code", app: "vscode" },
      { source: "brew", pkg: "fastfetch", name: "fastfetch", app: "fastfetch" },
    ],
  },
  fedora: {
    v: 1,
    system: "fedora",
    lang: "en",
    items: [
      { source: "dnf", pkg: "git", name: "Git", app: "git" },
      { source: "dnf", pkg: "htop", name: "htop", app: "htop" },
      { source: "flatpak", pkg: "com.spotify.Client", name: "Spotify", app: "spotify" },
      { source: "snap", pkg: "slack", name: "Slack", app: "slack" },
    ],
  },
  arch: {
    v: 1,
    system: "arch",
    lang: "en",
    items: [
      { source: "pacman", pkg: "git", name: "Git", app: "git" },
      { source: "pacman", pkg: "htop", name: "htop", app: "htop" },
      { source: "aur", pkg: "visual-studio-code-bin", name: "Visual Studio Code", app: "vscode" },
      { source: "flatpak", pkg: "com.discordapp.Discord", name: "Discord", app: "discord" },
      { source: "snap", pkg: "spotify", name: "Spotify", app: "spotify" },
    ],
  },
};

for (const [name, config] of Object.entries(SAMPLE_CONFIGS)) {
  const script = generateScript(config, { date: "2026-01-01", editUrl: "https://loadout-opal.vercel.app/" });
  const file = join(out, `${name}-${scriptFileName(config)}`);
  // PowerShell 5.1 needs a BOM to read UTF-8 files correctly.
  writeFileSync(file, config.system === "windows" ? `\uFEFF${script}` : script);
  console.log(`wrote ${file}`);
}
