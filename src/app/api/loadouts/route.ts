import { NextResponse } from "next/server";
import { z } from "zod";
import { loadoutConfigSchema, normalizeConfig } from "@/core/config";
import { saveLoadout, StoreUnavailableError } from "@/lib/loadouts";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { baseUrl } from "@/lib/site";

const MAX_BODY = 64 * 1024;

export async function POST(request: Request) {
  const limit = await rateLimit("save", clientIp(request.headers), 20, 60);
  if (!limit.success) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((limit.reset - Date.now()) / 1000))) } },
    );
  }

  const text = await request.text();
  if (text.length > MAX_BODY) return NextResponse.json({ error: "too_large" }, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = loadoutConfigSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_config", issues: z.flattenError(parsed.error) }, { status: 400 });
  }

  try {
    const id = await saveLoadout(normalizeConfig(parsed.data));
    return NextResponse.json({ id, url: `${baseUrl()}/${id}` }, { status: 201 });
  } catch (e) {
    if (e instanceof StoreUnavailableError) return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
    console.error("save failed", e);
    return NextResponse.json({ error: "internal" }, { status: 500 });
  }
}
