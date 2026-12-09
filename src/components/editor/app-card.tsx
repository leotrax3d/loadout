"use client";

import { Badge } from "@/components/ui/badge";
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { AppIcon } from "./app-icon";

/** One selectable app row (catalog and search results). */
export function AppRow({
  name,
  appId,
  description,
  badges,
  checked,
  onToggle,
  index = 0,
}: {
  index?: number;
  name: string;
  appId?: string;
  description?: string;
  badges?: string[];
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <Item
      variant="outline"
      size="sm"
      render={<button type="button" aria-pressed={checked} onClick={onToggle} />}
      style={{ animationDelay: `${Math.min(index, 20) * 12}ms` }}
      className={cn(
        "animate-in fade-in-0 slide-in-from-bottom-1 fill-mode-both duration-300 w-full cursor-pointer text-left transition-[background-color,border-color,box-shadow] hover:bg-muted/50 focus-visible:ring-ring/50 focus-visible:ring-3 outline-none",
        checked && "border-foreground bg-muted/40 ring-foreground ring-1 hover:bg-muted/60",
      )}
    >
      <ItemMedia>
        <AppIcon appId={appId} name={name} className="size-8" />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full truncate font-semibold">{name}</ItemTitle>
        {description && <ItemDescription className="line-clamp-1">{description}</ItemDescription>}
      </ItemContent>
      {badges && badges.length > 0 && (
        <div className="hidden gap-1 sm:flex">
          {badges.map((b) => (
            <Badge key={b} variant="outline">
              {b}
            </Badge>
          ))}
        </div>
      )}
    </Item>
  );
}

export const ROW_GRID = "grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3";
