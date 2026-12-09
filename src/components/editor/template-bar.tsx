"use client";

import { Button } from "@/components/ui/button";
import { useTemplates } from "./catalog-nav";

/** Mobile and tablet: templates as a scrolling row. */
export function TemplateBar() {
  const templates = useTemplates();
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
      {templates.map(({ id, name, description, Icon, add }) => (
        <Button key={id} variant="outline" size="sm" title={description} onClick={add} className="shrink-0">
          <Icon aria-hidden />
          {name}
        </Button>
      ))}
    </div>
  );
}
