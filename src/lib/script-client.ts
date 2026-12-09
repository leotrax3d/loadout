/** Command-line HTTP clients that should receive the raw script instead of HTML. */
const SCRIPT_CLIENTS = /\b(curl|wget|WindowsPowerShell|PowerShell|libfetch|aria2|HTTPie|xh)\//i;

export function isScriptClient(userAgent: string | null, accept: string | null): boolean {
  if (!userAgent) return true;
  if (SCRIPT_CLIENTS.test(userAgent)) return true;
  return !/Mozilla\//.test(userAgent) && !(accept ?? "").includes("text/html");
}

export function isPowerShellClient(userAgent: string | null): boolean {
  return !!userAgent && /PowerShell\//i.test(userAgent);
}

/** Header regex for next.config rewrites (must match isScriptClient's first rule). */
export const SCRIPT_CLIENT_UA_HEADER = ".*([Cc]url|[Ww]get|[Pp]ower[Ss]hell|libfetch|aria2|HTTPie|xh)/.*";
