import { NextResponse } from "next/server";
import { LIVE_SESSION_PATTERN, liveEventSchema, pushLiveEvent, readLiveEvents } from "@/lib/live";
import { clientIp, rateLimit } from "@/lib/ratelimit";

const MAX_BODY = 2048;
const noStore = { "Cache-Control": "no-store" };

/** The running script reports progress here (see runtime.sh / runtime.ps1). */
export async function POST(request: Request, { params }: RouteContext<"/api/live/[sid]">) {
  const { sid } = await params;
  if (!LIVE_SESSION_PATTERN.test(sid)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const [perSession, perIp] = await Promise.all([
    rateLimit("live-session", sid, 900, 600),
    rateLimit("live-ip", clientIp(request.headers), 1800, 600),
  ]);
  if (!perSession.success || !perIp.success) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const text = await request.text();
  if (text.length > MAX_BODY) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = liveEventSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "invalid_event" }, { status: 400 });

  try {
    const ok = await pushLiveEvent(sid, parsed.data);
    if (!ok) return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  } catch (e) {
    console.error("live push failed", e);
    return NextResponse.json({ error: "internal" }, { status: 500 });
  }
  return new NextResponse(null, { status: 204 });
}

/** The live page polls this. */
export async function GET(request: Request, { params }: RouteContext<"/api/live/[sid]">) {
  const { sid } = await params;
  if (!LIVE_SESSION_PATTERN.test(sid)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const limit = await rateLimit("live-read", clientIp(request.headers), 240, 60);
  if (!limit.success) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: noStore });
  try {
    const events = await readLiveEvents(sid);
    if (events === null) return NextResponse.json({ error: "storage_unavailable" }, { status: 503, headers: noStore });
    return NextResponse.json({ events }, { headers: noStore });
  } catch (e) {
    console.error("live read failed", e);
    return NextResponse.json({ error: "internal" }, { status: 500, headers: noStore });
  }
}
