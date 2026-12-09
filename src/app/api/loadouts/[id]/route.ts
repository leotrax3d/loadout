import { NextResponse } from "next/server";
import { SHORT_ID_PATTERN } from "@/core/shortid";
import { expiresAt, loadLoadout, StoreUnavailableError } from "@/lib/loadouts";
import { clientIp, rateLimit } from "@/lib/ratelimit";

/** Returns a stored loadout as JSON, so the editor can open a pasted short link. */
export async function GET(request: Request, { params }: RouteContext<"/api/loadouts/[id]">) {
  const { id } = await params;
  if (!SHORT_ID_PATTERN.test(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const limit = await rateLimit("load", clientIp(request.headers), 60, 60);
  if (!limit.success) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  try {
    const record = await loadLoadout(id);
    if (!record) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(
      { id, config: record.config, created: record.created, expires: new Date(expiresAt(record)).toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    if (e instanceof StoreUnavailableError) return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
    console.error("load failed", e);
    return NextResponse.json({ error: "internal" }, { status: 500 });
  }
}
