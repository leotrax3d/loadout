"use client";

import { create } from "zustand";
import { CATALOG } from "@/core/catalog";
import { availableSources, itemFromCatalog, type SelectionItem } from "@/core/selection";
import type { SourceId, SystemId } from "@/core/systems";

interface EditorState {
  system: SystemId | null;
  items: SelectionItem[];
  setSystem: (system: SystemId) => void;
  toggleApp: (appId: string) => void;
  addItem: (item: SelectionItem) => void;
  removeItem: (key: string) => void;
  setSource: (key: string, source: SourceId) => void;
  /** Uses this source for every item that has it on the current system. */
  setAllSources: (source: SourceId) => void;
  addTemplate: (templateId: string) => number;
  clear: () => void;
  replace: (state: { system?: SystemId | null; items: SelectionItem[] }) => void;
}

export const useEditor = create<EditorState>((set, get) => ({
  system: null,
  items: [],
  setSystem: (system) => set({ system }),
  toggleApp: (appId) => {
    const { items } = get();
    if (items.some((i) => i.key === appId)) {
      set({ items: items.filter((i) => i.key !== appId) });
    } else {
      const item = itemFromCatalog(appId);
      if (item) set({ items: [...items, item] });
    }
  },
  addItem: (item) => {
    const { items } = get();
    if (!items.some((i) => i.key === item.key)) set({ items: [...items, item] });
  },
  removeItem: (key) => set({ items: get().items.filter((i) => i.key !== key) }),
  setSource: (key, source) =>
    set({ items: get().items.map((i) => (i.key === key ? { ...i, source } : i)) }),
  setAllSources: (source) => {
    const { items, system } = get();
    if (!system) return;
    set({ items: items.map((i) => (availableSources(i, system).includes(source) ? { ...i, source } : i)) });
  },
  addTemplate: (templateId) => {
    const template = CATALOG.templates.find((t) => t.id === templateId);
    if (!template) return 0;
    const { items, system } = get();
    const existing = new Set(items.map((i) => i.key));
    // Only apps that exist on the chosen system.
    const added = template.apps
      .filter((id) => !existing.has(id))
      .map((id) => itemFromCatalog(id))
      .filter((i): i is SelectionItem => i !== null)
      .filter((i) => !system || availableSources(i, system).length > 0);
    set({ items: [...items, ...added] });
    return added.length;
  },
  clear: () => set({ items: [] }),
  replace: ({ system, items }) => set({ items, ...(system !== undefined ? { system } : {}) }),
}));
