"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";
import { decodeShare, encodeShare, type SharedState } from "@/core/share";
import { isSystemId, type SystemId } from "@/core/systems";

/** Packing lists kept in this browser only (localStorage), stored in the share-link format. */
const KEY = "loadout:lists";
const MAX_LISTS = 40;
export const LIST_NAME_MAX = 40;

const savedSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{6,16}$/),
  name: z.string().min(1).max(LIST_NAME_MAX),
  system: z.string().refine(isSystemId).optional(),
  count: z.number().int().min(0).max(300),
  updated: z.number().int(),
  data: z.string().max(20000),
});

export type SavedList = Omit<z.infer<typeof savedSchema>, "system"> & { system?: SystemId };

const EMPTY: SavedList[] = [];
let cache: { raw: string | null; lists: SavedList[] } | null = null;
const listeners = new Set<() => void>();

function read(): SavedList[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (cache && cache.raw === raw) return cache.lists;
  let lists: SavedList[] = EMPTY;
  try {
    const parsed = z.array(z.unknown()).parse(JSON.parse(raw ?? "[]"));
    lists = parsed
      .map((entry) => savedSchema.safeParse(entry))
      .filter((r) => r.success)
      .map((r) => r.data as SavedList)
      .sort((a, b) => b.updated - a.updated);
  } catch {
    lists = EMPTY;
  }
  cache = { raw, lists };
  return lists;
}

function write(lists: SavedList[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lists.slice(0, MAX_LISTS)));
  } catch {
    return false;
  }
  listeners.forEach((l) => l());
  return true;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSavedLists(): SavedList[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Saves the state under this name; an existing list with the same name is overwritten. */
export function saveList(name: string, state: SharedState): boolean {
  const clean = name.replace(/\s+/g, " ").trim().slice(0, LIST_NAME_MAX);
  if (!clean) return false;
  const lists = read();
  const existing = lists.find((l) => l.name.toLowerCase() === clean.toLowerCase());
  const entry: SavedList = {
    id: existing?.id ?? Math.random().toString(36).slice(2, 12).padEnd(8, "0"),
    name: clean,
    system: state.system,
    count: state.items.length,
    updated: Date.now(),
    data: encodeShare(state),
  };
  return write([entry, ...lists.filter((l) => l.id !== entry.id)]);
}

export function deleteList(id: string) {
  write(read().filter((l) => l.id !== id));
}

export function restoreList(list: SavedList) {
  write([list, ...read().filter((l) => l.id !== list.id)]);
}

export function loadList(list: SavedList): SharedState | null {
  return decodeShare(list.data);
}
