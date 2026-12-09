import { getIcon } from "@/core/catalog";
import { cn } from "@/lib/utils";

function luminance(hex: string): number {
  const n = parseInt(hex, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function hashHue(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export function AppIcon({ icon, name, className }: { icon?: string; name: string; className?: string }) {
  const data = getIcon(icon);
  if (data) {
    const lum = luminance(data.hex);
    // Very dark / very light brand colours would vanish on one of the themes.
    const adaptive = lum < 0.05 || lum > 0.85;
    return (
      <svg
        role="img"
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={cn("size-8 shrink-0", adaptive && "text-foreground", className)}
        fill={adaptive ? "currentColor" : `#${data.hex}`}
      >
        <path d={data.path} />
      </svg>
    );
  }
  const hue = hashHue(name);
  return (
    <span
      aria-hidden="true"
      className={cn("flex size-8 shrink-0 items-center justify-center rounded-md text-sm font-semibold text-white", className)}
      style={{ backgroundColor: `hsl(${hue} 45% 42%)` }}
    >
      {name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}
