import { appIconUrl, getApp, getIcon } from "@/core/catalog";
import { cn } from "@/lib/utils";

function hashHue(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

/**
 * App icon in one consistent style: the bundled Papirus icon if there is one,
 * otherwise a rounded tile in the brand colour with a white logo (simple-icons)
 * or the first letter.
 */
export function AppIcon({ appId, name, className }: { appId?: string; name: string; className?: string }) {
  const url = appIconUrl(appId);
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element -- tiny local SVGs, no optimisation needed
    return <img src={url} alt="" aria-hidden="true" className={cn("size-8 shrink-0", className)} loading="lazy" />;
  }
  const brand = getIcon(appId ? getApp(appId)?.icon : undefined);
  const hue = hashHue(name);
  const bg = brand ? `#${brand.hex}` : `hsl(${hue} 55% 50%)`;
  return (
    <span aria-hidden="true" className={cn("relative flex size-8 shrink-0 items-center justify-center", className)}>
      <span
        className="absolute inset-[6%] rounded-[28%] shadow-sm"
        style={{ background: `linear-gradient(160deg, color-mix(in oklch, ${bg} 80%, white), ${bg})` }}
      />
      {brand ? (
        <svg viewBox="0 0 24 24" className="relative size-[50%] fill-white drop-shadow-sm">
          <path d={brand.path} />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="relative size-full">
          <text x="12" y="16.2" textAnchor="middle" fontSize="11" fontWeight="700" fill="white" fontFamily="system-ui, sans-serif">
            {name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 1).toUpperCase() || "?"}
          </text>
        </svg>
      )}
    </span>
  );
}
