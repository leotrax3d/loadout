import { NextResponse, type NextRequest } from "next/server";
import { CATALOG } from "@/core/catalog";
import { mergeHits } from "@/core/search/merge";
import type { SearchHit, SearchResponse } from "@/core/search/types";
import { isSystemId, sourcesFor, type SourceId } from "@/core/systems";
import { clientIp, rateLimit } from "@/lib/ratelimit";
import { getStore } from "@/lib/redis";
import { ADAPTERS } from "@/lib/search/adapters";

const SOURCE_TIMEOUT_MS = 4500;
const CACHE_TTL_S = 6 * 3600;
const QUERY_RE = /^[\p{L}\p{N} .+#@_-]{2,48}$/u;

async function searchSource(source: SourceId, q: string): Promise<SearchHit[]> {
  const store = getStore();
  const key = `search:v1:${source}:${q}`;
  const cached = await store?.get<SearchHit[]>(key).catch(() => null);
  if (cached) return cached;
  const hits = await ADAPTERS[source].search(q, AbortSignal.timeout(SOURCE_TIMEOUT_MS));
  await store?.set(key, hits, { ex: CACHE_TTL_S }).catch(() => undefined);
  return hits;
}

export async function GET(req: NextRequest) {
  const system = req.nextUrl.searchParams.get("system");
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  if (!isSystemId(system) || !QUERY_RE.test(q)) {
    return NextResponse.json({ error: "invalid query" }, { status: 400 });
  }
  const limit = await rateLimit("search", clientIp(req.headers), 60, 60);
  if (!limit.success) {
    return NextResponse.json({ error: "rate limited" }, { status: 429, headers: { "Retry-After": "60" } });
  }

  const sources = sourcesFor(system);
  const results = await Promise.allSettled(sources.map((s) => searchSource(s, q)));
  const hits: SearchHit[] = [];
  const errors: SourceId[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") hits.push(...r.value);
    else {
      errors.push(sources[i]);
      console.warn(`search ${sources[i]} failed:`, (r.reason as Error)?.message);
    }
  });

  const body: SearchResponse = { query: q, system, hits: mergeHits(hits, CATALOG.apps, q).slice(0, 30), errors };
  return NextResponse.json(body, {
    headers: {
      // Partial results are cached only briefly.
      "Cache-Control": errors.length
        ? "public, s-maxage=60"
        : "public, max-age=300, s-maxage=21600, stale-while-revalidate=86400",
    },
  });
}
