import { describe, expect, it } from "vitest";
import { buildConfig, itemFromCatalog, resolveSource, selectionFromConfig, type SelectionItem } from "@/core/selection";
import { decodeShare, encodeShare } from "@/core/share";
import { computeWarnings } from "@/core/warnings";
import { compressToEncodedURIComponent } from "lz-string";

const firefox = itemFromCatalog("firefox")!;
const vscode = itemFromCatalog("vscode")!;
const notepad = itemFromCatalog("notepad-plus-plus")!;

describe("source selection", () => {
  it("follows the default priority", () => {
    expect(resolveSource(firefox, "windows")).toBe("winget");
    expect(resolveSource(firefox, "fedora")).toBe("dnf");
    expect(resolveSource(firefox, "arch")).toBe("pacman");
  });

  it("uses the catalog recommendation", () => {
    expect(resolveSource(firefox, "debian")).toBe("flatpak");
    expect(resolveSource(vscode, "debian")).toBe("snap");
  });

  it("honours an explicit user choice and falls back when unavailable", () => {
    const choco = { ...firefox, source: "choco" as const };
    expect(resolveSource(choco, "windows")).toBe("choco");
    expect(resolveSource(choco, "arch")).toBe("pacman");
  });

  it("only uses snap on arch when chosen explicitly", () => {
    expect(resolveSource(vscode, "arch")).toBe("aur");
    expect(resolveSource({ ...vscode, source: "snap" }, "arch")).toBe("snap");
  });

  it("marks apps without a source on the target system as unavailable", () => {
    const { config, unavailable } = buildConfig([firefox, notepad], "debian", "en");
    expect(unavailable.map((u) => u.key)).toEqual(["notepad-plus-plus"]);
    expect(config?.items.map((i) => i.pkg)).toEqual(["org.mozilla.firefox"]);
  });

  it("round-trips through a config", () => {
    const { config } = buildConfig([firefox, { ...vscode, source: "scoop" }], "windows", "de");
    const back = selectionFromConfig(config!);
    expect(back.map((b) => b.key).sort()).toEqual(["firefox", "vscode"]);
    expect(back.find((b) => b.key === "vscode")?.source).toBe("scoop");
  });
});

describe("share links", () => {
  it("round-trips catalog and custom items", () => {
    const custom: SelectionItem = { key: "aur:yay-bin", name: "yay", packages: { aur: "yay-bin" } };
    const encoded = encodeShare({ system: "arch", lang: "de", items: [firefox, { ...vscode, source: "snap" }, custom] });
    const decoded = decodeShare(encoded)!;
    expect(decoded.system).toBe("arch");
    expect(decoded.lang).toBe("de");
    expect(decoded.items.map((i) => i.key)).toEqual(["firefox", "vscode", "aur:yay-bin"]);
    expect(decoded.items[1]!.source).toBe("snap");
    expect(buildConfig(decoded.items, "arch", "de")).toEqual(
      buildConfig([firefox, { ...vscode, source: "snap" }, custom], "arch", "de"),
    );
  });

  it("drops malicious entries from untrusted links", () => {
    const evil = compressToEncodedURIComponent(
      JSON.stringify({
        v: 1,
        s: "debian",
        i: [
          { n: "Evil'; rm -rf /", p: { apt: "x; rm -rf /", flatpak: "org.example.App" } },
          { n: "Bad", p: { apt: "$(reboot)" } },
          ["not-a-catalog-app"],
          ["firefox"],
        ],
      }),
    );
    const decoded = decodeShare(evil)!;
    expect(decoded.items.map((i) => i.key)).toEqual(["flatpak:org.example.App", "firefox"]);
    expect(decoded.items[0]!.packages).toEqual({ flatpak: "org.example.App" });
    expect(decoded.items[0]!.name).not.toMatch(/['$;]/);
  });

  it("returns null for garbage", () => {
    expect(decodeShare("not-valid")).toBeNull();
    expect(decodeShare(compressToEncodedURIComponent('{"v":2}'))).toBeNull();
  });
});

describe("warnings", () => {
  it("covers arch specifics", () => {
    const { config } = buildConfig([vscode, { ...firefox, source: "snap" }], "arch", "en");
    const ids = computeWarnings(config!).map((w) => w.id);
    expect(ids).toEqual(expect.arrayContaining(["admin", "bootstrap", "snapArch", "aur", "pacmanUpgrade"]));
  });

  it("covers windows scoop and reboot", () => {
    const { config } = buildConfig([{ ...vscode, source: "scoop" }, itemFromCatalog("wsl")!], "windows", "en");
    const warnings = computeWarnings(config!);
    expect(warnings.map((w) => w.id)).toEqual(expect.arrayContaining(["scoopAdmin", "reboot", "bootstrap"]));
    expect(warnings.find((w) => w.id === "reboot")?.values?.apps).toBe("WSL");
  });
});
