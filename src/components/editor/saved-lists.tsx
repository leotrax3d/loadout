"use client";

import { BookmarkIcon, Trash2Icon } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { deleteList, LIST_NAME_MAX, loadList, restoreList, saveList, useSavedLists, type SavedList } from "@/lib/saved-lists";
import { useEditor } from "@/lib/store";
import { SystemGlyph } from "./system-picker";

/** Replaces the selection with a saved list; the toast can undo it. */
export function useLoadList() {
  const t = useTranslations("lists");
  const replace = useEditor((s) => s.replace);
  return (list: SavedList) => {
    const state = loadList(list);
    if (!state) {
      toast.error(t("broken"));
      return false;
    }
    const before = useEditor.getState();
    const previous = { system: before.system, items: before.items };
    replace({ system: state.system ?? previous.system, items: state.items });
    toast.success(t("loaded", { name: list.name }), {
      action: previous.items.length ? { label: t("undo"), onClick: () => replace(previous) } : undefined,
    });
    return true;
  };
}

function ListRow({ list, onLoad }: { list: SavedList; onLoad: (list: SavedList) => void }) {
  const t = useTranslations();
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const remove = () => {
    deleteList(list.id);
    toast(t("lists.deleted", { name: list.name }), {
      action: { label: t("lists.undo"), onClick: () => restoreList(list) },
    });
  };
  return (
    <Item variant="outline" size="sm" className="animate-in fade-in-0 slide-in-from-top-1 duration-200">
      <ItemMedia variant="icon">{list.system ? <SystemGlyph system={list.system} /> : <BookmarkIcon />}</ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full truncate font-semibold">{list.name}</ItemTitle>
        <ItemDescription className="tabular-nums">
          {t("cart.count", { count: list.count })}
          {list.system && ` · ${t(`systems.${list.system}.short`)}`}
          {" · "}
          {format.relativeTime(list.updated, now)}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button variant="outline" size="sm" onClick={() => onLoad(list)}>
          {t("lists.load")}
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={t("lists.delete", { name: list.name })} onClick={remove}>
          <Trash2Icon aria-hidden className="text-muted-foreground" />
        </Button>
      </ItemActions>
    </Item>
  );
}

export function SavedListsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("lists");
  const lists = useSavedLists();
  const system = useEditor((s) => s.system);
  const items = useEditor((s) => s.items);
  const load = useLoadList();
  const [name, setName] = useState("");
  const exists = lists.some((l) => l.name.toLowerCase() === name.trim().toLowerCase());

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !items.length) return;
    if (saveList(name, { system: system ?? undefined, items })) {
      toast.success(t("saved", { name: name.trim() }));
      setName("");
    } else {
      toast.error(t("storageFull"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-5 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("local")}</DialogDescription>
        </DialogHeader>

        <form onSubmit={save}>
          <InputGroup className="h-10">
            <InputGroupInput
              value={name}
              maxLength={LIST_NAME_MAX}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("namePlaceholder")}
              aria-label={t("name")}
              disabled={!items.length}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton type="submit" variant="default" size="sm" disabled={!items.length || !name.trim()}>
                {exists ? t("overwrite") : t("save")}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          {!items.length && <p className="text-muted-foreground mt-2 text-xs">{t("nothingToSave")}</p>}
        </form>

        {lists.length > 0 ? (
          <ItemGroup className="-mx-1 max-h-[50svh] gap-2 overflow-y-auto px-1 py-1">
            {lists.map((list) => (
              <ListRow
                key={list.id}
                list={list}
                onLoad={(l) => {
                  if (load(l)) onOpenChange(false);
                }}
              />
            ))}
          </ItemGroup>
        ) : (
          <p className="text-muted-foreground py-6 text-center text-sm">{t("empty")}</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Quick access in the empty packing list. */
export function RecentLists() {
  const t = useTranslations("lists");
  const lists = useSavedLists();
  const load = useLoadList();
  if (!lists.length) return null;
  return (
    <div className="w-full space-y-1.5 text-left">
      <p className="text-muted-foreground px-1 text-xs font-medium">{t("title")}</p>
      {lists.slice(0, 4).map((list) => (
        <Button
          key={list.id}
          variant="outline"
          className="h-auto w-full justify-start gap-2.5 py-2"
          onClick={() => load(list)}
        >
          {list.system ? <SystemGlyph system={list.system} /> : <BookmarkIcon aria-hidden />}
          <span className="min-w-0 flex-1 truncate text-left font-medium">{list.name}</span>
          <span className="text-muted-foreground text-xs tabular-nums">{list.count}</span>
        </Button>
      ))}
    </div>
  );
}
