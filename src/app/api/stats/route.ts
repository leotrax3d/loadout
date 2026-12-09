import { NextResponse } from "next/server";
import { countLinks } from "@/lib/loadouts";

/** Public counter for the footer; cached at the edge for a few minutes. */
export async function GET() {
  try {
    const links = await countLinks();
    return NextResponse.json(
      { links },
      { headers: { "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch (e) {
    console.error("stats failed", e);
    return NextResponse.json({ links: null }, { headers: { "Cache-Control": "no-store" } });
  }
}
