import { beforeEach, describe, expect, it, vi } from "vitest";
import { itemFromCatalog, type SelectionItem } from "@/core/selection";
import { deleteList, loadList, restoreList, saveList } from "@/lib/saved-lists";

const mem = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
});
vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });

const stored = () => JSON.parse(mem.get("loadout:lists") ?? "[]") as { id: string; name: string; count: number }[];
const items = ["git", "vlc"].map((id) => itemFromCatalog(id)).filter(Boolean) as SelectionItem[];

beforeEach(() => mem.clear());

describe("saved lists", () => {
  it("saves, overwrites by name and loads back", () => {
    expect(saveList("  Work  laptop ", { system: "arch", items })).toBe(true);
    expect(saveList("work laptop", { system: "arch", items: items.slice(0, 1) })).toBe(true);
    const lists = stored();
    expect(lists).toHaveLength(1);
    expect(lists[0]).toMatchObject({ name: "work laptop", count: 1 });
    const state = loadList(lists[0] as never);
    expect(state?.system).toBe("arch");
    expect(state?.items.map((i) => i.app)).toEqual(["git"]);
  });

  it("deletes and restores, ignores junk", () => {
    saveList("A", { system: "windows", items });
    const [list] = stored();
    deleteList(list.id);
    expect(stored()).toHaveLength(0);
    restoreList(list as never);
    expect(stored()).toHaveLength(1);
    expect(saveList("   ", { items })).toBe(false);
    mem.set("loadout:lists", '[{"id":"<x>","name":"x"}, 5]');
    saveList("B", { items });
    expect(stored().map((l) => l.name)).toEqual(["B"]);
  });
});
