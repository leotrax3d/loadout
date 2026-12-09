import { describe, expect, it } from "vitest";
import de from "../messages/de.json";
import en from "../messages/en.json";
import { negotiateLocale } from "@/i18n/config";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("i18n", () => {
  it("de and en have identical keys", () => {
    expect(keys(de).sort()).toEqual(keys(en).sort());
  });

  it.each([
    ["de-DE,de;q=0.9,en;q=0.8", "de"],
    ["en-US,en;q=0.9", "en"],
    ["fr-FR,fr;q=0.9,de;q=0.5", "de"],
    ["fr", "en"],
    [null, "en"],
    ["en;q=0.2,de;q=0.8", "de"],
  ])("negotiates %s -> %s", (header, expected) => {
    expect(negotiateLocale(header)).toBe(expected);
  });
});
