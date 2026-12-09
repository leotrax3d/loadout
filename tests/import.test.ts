import { describe, expect, it } from "vitest";
import { parseImport } from "@/core/import";
import { encodeShare } from "@/core/share";
import { itemFromCatalog } from "@/core/selection";

const keys = (r: ReturnType<typeof parseImport>) => (r.kind === "list" ? r.matched.map((i) => i.key) : []);

describe("parseImport: links", () => {
  it("reads short links, also inside install commands", () => {
    expect(parseImport("https://loadout-opal.vercel.app/AbCd1234")).toEqual({ kind: "short", id: "AbCd1234" });
    expect(parseImport("irm https://example.com/AbCd1234 | iex")).toEqual({ kind: "short", id: "AbCd1234" });
    expect(parseImport("curl -fsSL https://x.dev/AbCd1234.sh | bash")).toEqual({ kind: "short", id: "AbCd1234" });
    expect(parseImport("https://x.dev/l/AbCd1234")).toEqual({ kind: "short", id: "AbCd1234" });
  });

  it("reads share links", () => {
    const hash = encodeShare({ system: "arch", items: [itemFromCatalog("git")!] });
    const r = parseImport(`https://x.dev/#s=${hash}`);
    expect(r.kind).toBe("share");
    if (r.kind === "share") {
      expect(r.system).toBe("arch");
      expect(r.items.map((i) => i.key)).toEqual(["git"]);
    }
  });
});

describe("parseImport: package lists", () => {
  it("winget export JSON", () => {
    const json = JSON.stringify({
      Sources: [{ Packages: [{ PackageIdentifier: "Mozilla.Firefox" }, { PackageIdentifier: "Some.Tool" }, { PackageIdentifier: "bad id; rm" }] }],
    });
    const r = parseImport(json);
    expect(r.kind === "list" && r.system).toBe("windows");
    expect(keys(r)).toEqual(["firefox"]);
    expect(r.kind === "list" && r.other.map((i) => i.packages.winget)).toEqual(["Some.Tool"]);
  });

  it("scoop export and choco list", () => {
    expect(keys(parseImport(JSON.stringify({ apps: [{ Name: "vlc", Source: "extras" }] })))).toEqual(["vlc"]);
    const choco = "Chocolatey v2.2.2\n7zip 23.1.0\nvlc 3.0.20\n2 packages installed.";
    const r = parseImport(choco);
    expect(r.kind === "list" && r.system).toBe("windows");
    expect(keys(r)).toEqual(["7zip", "vlc"]);
  });

  it("plain lists: guesses the distribution from catalog hits", () => {
    const r = parseImport("git\nneovim\nlibc6\nlibgtk-3-0\n7zip\n");
    expect(r.kind).toBe("list");
    expect(keys(r)).toEqual(["git", "neovim", "7zip"]);
    expect(r.kind === "list" && r.other.length).toBe(2);
  });

  it("uses the current system for plain lists", () => {
    const r = parseImport("steam\nfirefox", "arch");
    expect(r.kind === "list" && r.system).toBe("arch");
    expect(keys(r)).toEqual(["steam", "firefox"]);
  });

  it("dnf repoquery, apt list, pacman -Qe", () => {
    const dnf = parseImport("firefox-0:133.0-1.fc41.x86_64\ngit-2.47.1-1.fc41.x86_64");
    expect(dnf.kind === "list" && dnf.system).toBe("fedora");
    expect(keys(dnf)).toEqual(["firefox", "git"]);
    const apt = parseImport("Listing...\nvlc/stable,now 3.0.21 amd64 [installed]\ngit/stable,now 1:2.39 amd64 [installed]");
    expect(apt.kind === "list" && apt.system).toBe("debian");
    expect(keys(apt)).toEqual(["vlc", "git"]);
    const pac = parseImport("steam 1.0.0.81-2\nvlc 3.0.21-5");
    expect(pac.kind === "list" && pac.system).toBe("arch");
    expect(keys(pac)).toEqual(["steam", "vlc"]);
  });

  it("flatpak list with columns", () => {
    const r = parseImport("Firefox\torg.mozilla.firefox\t133.0\tstable\tsystem\nObsidian\tmd.obsidian.Obsidian\t1.7\tstable\tsystem", "debian");
    expect(keys(r)).toEqual(["firefox", "obsidian"]);
    expect(r.kind === "list" && r.matched[0].source).toBe("flatpak");
  });

  it("never lets invalid ids through", () => {
    const r = parseImport("$(reboot)\n--force\nfoo;bar\n`id`", "debian");
    expect(r.kind === "list" && r.matched.length + r.other.length).toBe(0);
  });
});
