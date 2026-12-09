import { describe, expect, it } from "vitest";
import { CATALOG } from "@/core/catalog";
import { homepageDomain, mergeHits } from "@/core/search/merge";
import type { SearchHit } from "@/core/search/types";
import { parseChocoFeed, searchIndex } from "@/lib/search/adapters";

const h = (source: SearchHit["source"], id: string, name: string, rest: Partial<SearchHit> = {}): SearchHit => ({
  source,
  id,
  name,
  ...rest,
});

describe("mergeHits", () => {
  it("merges via catalog mapping", () => {
    const m = mergeHits([h("apt", "gimp", "gimp"), h("flatpak", "org.gimp.GIMP", "GNU Image Manipulation Program")], CATALOG.apps, "gimp");
    expect(m).toHaveLength(1);
    expect(m[0].app).toBe("gimp");
    expect(m[0].packages).toEqual({ apt: "gimp", flatpak: "org.gimp.GIMP" });
  });

  it("merges via Repology project and homepage domain", () => {
    const m = mergeHits(
      [
        h("apt", "foo-bin", "foo", { project: "foo" }),
        h("dnf", "foo", "foo", { project: "foo" }),
        h("flatpak", "org.foo.Foo", "Foo Studio", { homepage: "https://foo.example/" }),
        h("snap", "foo-studio", "Foo Studio", { homepage: "https://www.foo.example/download" }),
      ],
      [],
    );
    expect(m.map((x) => Object.keys(x.packages).sort())).toEqual([["apt", "dnf"], ["flatpak", "snap"]]);
  });

  it("keeps hits apart when in doubt", () => {
    const m = mergeHits(
      [
        h("flatpak", "org.a.Notes", "Notes", { homepage: "https://a.example" }),
        h("snap", "notes", "Notes", { homepage: "https://b.example" }),
        h("apt", "bar", "bar", { project: "bar" }),
        h("dnf", "bar", "bar", { project: "bar2" }),
        h("aur", "x", "X"),
        h("aur", "x-git", "X"),
      ],
      [],
    );
    expect(m).toHaveLength(6);
  });

  it("never merges two different catalog apps", () => {
    const m = mergeHits([h("apt", "gimp", "Firefox"), h("snap", "firefox", "Firefox")], CATALOG.apps);
    expect(m).toHaveLength(2);
  });

  it("ranks exact and catalog matches first", () => {
    const m = mergeHits([h("aur", "gimp-plugin", "gimp-plugin"), h("pacman", "gimp", "gimp")], CATALOG.apps, "gimp");
    expect(m[0].app).toBe("gimp");
  });

  it("ignores shared code hosts as merge domain", () => {
    expect(homepageDomain("https://github.com/a/b")).toBeUndefined();
    expect(homepageDomain("https://foo.github.io/x")).toBe("foo.github.io");
    expect(homepageDomain("https://www.gimp.org/")).toBe("gimp.org");
    expect(homepageDomain("javascript:alert(1)")).toBeUndefined();
  });
});

describe("adapters", () => {
  it("parses the Chocolatey Atom feed", () => {
    const xml = `<feed><entry><id>x</id><title type="text">vlc</title><m:properties>
      <d:Title>VLC media player</d:Title><d:Version>3.0.20</d:Version>
      <d:Summary>Media &amp; more</d:Summary><d:ProjectUrl>https://www.videolan.org/</d:ProjectUrl></m:properties></entry></feed>`;
    expect(parseChocoFeed(xml)).toEqual([
      { id: "vlc", title: "VLC media player", version: "3.0.20", description: "Media & more", homepage: "https://www.videolan.org/" },
    ]);
  });

  it("ranks index rows", () => {
    const rows: [string, string, string, string, string][] = [
      ["main/vlc-nightly", "vlc-nightly", "", "", ""],
      ["extras/vlc", "vlc", "3", "Media player", ""],
      ["main/other", "other", "", "plays vlc files", ""],
    ];
    const r = searchIndex(rows, "vlc", (id) => id.slice(id.indexOf("/") + 1));
    expect(r.map((x) => x[0])).toEqual(["extras/vlc", "main/vlc-nightly", "main/other"]);
  });
});
