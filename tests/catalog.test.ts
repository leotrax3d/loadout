import { describe, expect, it } from "vitest";
import catalogJson from "@/generated/catalog.json";
import { catalogAppSchema, validateCatalog } from "@/core/catalog-schema";
import { SYSTEM_IDS } from "@/core/systems";

const catalog = catalogJson as unknown as ReturnType<typeof validateCatalog>;

describe("catalog", () => {
  it("has a reasonable number of apps and all five templates", () => {
    expect(catalog.apps.length).toBeGreaterThanOrEqual(80);
    expect(catalog.templates.map((t) => t.id).sort()).toEqual(["creative", "developer", "essentials", "gaming", "office"]);
  });

  it("every app is valid and installable on at least one system", () => {
    for (const app of catalog.apps) {
      expect(catalogAppSchema.safeParse(app).success, app.id).toBe(true);
      expect(Object.keys(app.packages).length, app.id).toBeGreaterThan(0);
    }
  });

  it("every system has apps in every template", () => {
    for (const template of catalog.templates) {
      for (const system of SYSTEM_IDS) {
        const apps = template.apps.map((id) => catalog.apps.find((a) => a.id === id)!);
        const sources =
          system === "windows" ? ["winget", "choco", "scoop"] : ["apt", "dnf", "pacman", "aur", "flatpak", "snap", "brew"];
        expect(apps.some((a) => sources.some((s) => s in a.packages)), `${template.id}/${system}`).toBe(true);
      }
    }
  });

  it("rejects bad entries", () => {
    const base = {
      id: "x",
      name: "X",
      description: { de: "Ein Test", en: "A test" },
      categories: ["utilities"],
      homepage: "https://example.org",
      packages: { winget: "X.X" },
    };
    expect(catalogAppSchema.safeParse(base).success).toBe(true);
    expect(catalogAppSchema.safeParse({ ...base, packages: { winget: "x; rm -rf /" } }).success).toBe(false);
    expect(catalogAppSchema.safeParse({ ...base, homepage: "http://example.org" }).success).toBe(false);
    expect(catalogAppSchema.safeParse({ ...base, recommended: { debian: "apt" } }).success).toBe(false);
    expect(catalogAppSchema.safeParse({ ...base, unknown: 1 }).success).toBe(false);
    expect(() => validateCatalog({ apps: [base, base], templates: [] })).toThrow(/duplicate/);
  });
});
