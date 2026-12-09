import { describe, expect, it } from "vitest";
import { SOURCE_IDS } from "@/core/systems";
import { isValidName, isValidPackageId, sanitizeName } from "@/core/validate";

const MALICIOUS = [
  "; rm -rf /",
  "foo; rm -rf /",
  "$(reboot)",
  "`reboot`",
  "foo`nbar",
  "foo\nrm -rf /",
  "foo\r\nbar",
  "foo && bar",
  "foo | bar",
  "foo > /etc/passwd",
  "-rf",
  "--help",
  "foo bar",
  "'; Remove-Item C:\\ -Recurse #",
  "\u2019; Stop-Computer; \u2018",
  "foo\u202Egnp",
  "foo\u200Bbar",
  "ｆｏｏ",
  "foo$bar",
  "foo\\bar",
  "../../etc/passwd",
  "extras/../../x",
  "",
  "a".repeat(200),
];

describe("package id allow-lists", () => {
  it.each(SOURCE_IDS)("%s rejects malicious input", (source) => {
    for (const bad of MALICIOUS) expect(isValidPackageId(source, bad), JSON.stringify(bad)).toBe(false);
  });

  it.each([
    ["winget", "Mozilla.Firefox"],
    ["winget", "Notepad++.Notepad++"],
    ["winget", "Microsoft.VCRedist.2015+.x64"],
    ["winget", "Adobe.Acrobat.Reader.64-bit"],
    ["choco", "notepadplusplus"],
    ["choco", "rustup.install"],
    ["scoop", "extras/vscode"],
    ["scoop", "main/7zip"],
    ["apt", "g++"],
    ["apt", "docker.io"],
    ["dnf", "java-25-openjdk-devel"],
    ["pacman", "jdk21-openjdk"],
    ["aur", "visual-studio-code-bin"],
    ["flatpak", "org.mozilla.firefox"],
    ["flatpak", "io.gitlab.librewolf-community"],
    ["snap", "code:classic"],
    ["snap", "zoom-client"],
    ["brew", "python@3.13"],
  ] as const)("%s accepts %s", (source, id) => {
    expect(isValidPackageId(source, id)).toBe(true);
  });

  it("rejects scoop buckets that are not allow-listed", () => {
    expect(isValidPackageId("scoop", "evil/app")).toBe(false);
    expect(isValidPackageId("scoop", "vscode")).toBe(false);
  });

  it("rejects winget ids without a publisher part", () => {
    expect(isValidPackageId("winget", "firefox")).toBe(false);
  });
});

describe("display names", () => {
  it("accepts normal names", () => {
    for (const n of ["Firefox", "7-Zip", "Notepad++", "Microsoft .NET Desktop Runtime 8", "Prism Launcher", "Übersetzer", "C#"]) {
      expect(isValidName(n), n).toBe(true);
    }
  });

  it("rejects quotes, shell and control characters", () => {
    for (const n of ["a'b", 'a"b', "a`b", "a$b", "a\\b", "a\nb", "a;b", "a|b", "a\u2019b", "a\u201Eb", "a\u202Eb", "'"]) {
      expect(isValidName(n), JSON.stringify(n)).toBe(false);
    }
  });

  it("sanitizes upstream names", () => {
    expect(sanitizeName("Foo's \"Bar\" $(x)", "x")).toBe("Foo s Bar (x)");
    expect(sanitizeName("\n\n", "fallback")).toBe("fallback");
  });
});
