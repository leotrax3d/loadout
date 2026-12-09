"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { AppIcon } from "./app-icon";

/** One selectable app row (catalog and search results). */
export function AppRow({
  name,
  appId,
  description,
  meta,
  checked,
  onToggle,
}: {
  name: string;
  appId?: string;
  description?: string;
  meta?: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <Item
      variant="outline"
      size="sm"
      render={<label />}
      className={cn(
        "hover:bg-accent/60 cursor-pointer has-[:focus-visible]:ring-ring/50 has-[:focus-visible]:ring-3",
        checked && "border-foreground bg-accent/60",
      )}
    >
      <ItemMedia>
        <AppIcon appId={appId} name={name} className="size-8" />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full truncate">{name}</ItemTitle>
        {description && <ItemDescription className="line-clamp-1">{description}</ItemDescription>}
      </ItemContent>
      {meta && <span className="text-muted-foreground hidden font-mono text-xs sm:inline">{meta}</span>}
      <ItemActions>
        <Checkbox checked={checked} onCheckedChange={onToggle} aria-label={name} />
      </ItemActions>
    </Item>
  );
}

export const ROW_GRID = "grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3";
