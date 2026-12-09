import type { ScriptAction } from "@/core/generators";
import { generateScript } from "@/core/generators";
import { bashQuote, psQuote } from "@/core/generators/common";
import { SHORT_ID_PATTERN } from "@/core/shortid";
import { loadLoadout } from "@/lib/loadouts";
import { isPowerShellClient } from "@/lib/script-client";
import { baseUrl } from "@/lib/site";

const ACTIONS: ScriptAction[] = ["install", "update", "uninstall"];

function text(body: string, init: { status?: number; cache?: boolean; headers?: Record<string, string> } = {}) {
  return new Response(body, {
    status: init.status ?? 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": init.cache ? "public, max-age=300, s-maxage=3600" : "no-store",
      ...init.headers,
    },
  });
}

/** A script that only prints an error and fails – for terminals that requested an unknown loadout. */
function errorScript(shell: "ps1" | "sh", message: string) {
  // Served with status 200 on purpose: "curl -f" would otherwise swallow the message and bash would exit 0.
  if (shell === "ps1") {
    return text(`Write-Host ${psQuote(message)} -ForegroundColor Red\r\nthrow ${psQuote(message)}\r\n`, {
      headers: { "X-Loadout-Error": "1" },
    });
  }
  return text(`#!/usr/bin/env bash\nprintf '%s\\n' ${bashQuote(message)} >&2\nexit 1\n`, {
    headers: { "X-Loadout-Error": "1" },
  });
}

function liveBase(request: Request, fallback: string): string {
  try {
    const origin = new URL(request.url).origin;
    return /^https?:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(origin) ? origin : fallback;
  } catch {
    return fallback;
  }
}

export async function GET(request: Request, ctx: RouteContext<"/api/script/[file]">) {
  const { file } = await ctx.params;
  const url = new URL(request.url);
  // "<id>", "<id>.ps1" or "<id>.sh" (the extension forces the shell)
  const match = /^(.+?)(?:\.(ps1|sh))?$/.exec(file);
  const id = match?.[1] ?? "";
  const requested = match?.[2] ?? null;
  const explicit = requested === "ps1" || requested === "sh";
  const actionParam = url.searchParams.get("action") ?? "install";
  const action = (ACTIONS as string[]).includes(actionParam) ? (actionParam as ScriptAction) : "install";
  const guessShell: "ps1" | "sh" = explicit ? (requested as "ps1" | "sh") : isPowerShellClient(request.headers.get("user-agent")) ? "ps1" : "sh";
  const base = baseUrl();

  if (!SHORT_ID_PATTERN.test(id)) return errorScript(guessShell, `Loadout: invalid id. Create a new one at ${base}`);

  let record;
  try {
    record = await loadLoadout(id);
  } catch {
    return errorScript(guessShell, "Loadout: storage is temporarily unavailable, please try again later.");
  }
  if (!record) return errorScript(guessShell, `Loadout ${id} not found. Create a new one at ${base}`);

  const shell = record.config.system === "windows" ? "ps1" : "sh";
  if (explicit && requested !== shell) {
    const msg =
      shell === "ps1"
        ? `Loadout ${id} is for Windows. Use: irm ${base}/${id}.ps1 | iex`
        : `Loadout ${id} is for Linux. Use: curl -fsSL ${base}/${id}.sh | bash`;
    return errorScript(requested as "ps1" | "sh", msg);
  }

  const script = generateScript(record.config, {
    date: record.created,
    editUrl: `${base}/${id}`,
    selfUrl: shell === "ps1" ? `${base}/${id}.ps1${action === "install" ? "" : `?action=${action}`}` : undefined,
    defaultAction: action,
    // Report to the host the script was fetched from (works on preview deployments too).
    live: { base: liveBase(request, base), id },
  });
  return text(script, {
    cache: explicit,
    headers: {
      "Content-Disposition": `inline; filename="loadout-${id}.${shell}"`,
      ...(explicit ? {} : { Vary: "User-Agent" }),
    },
  });
}
