import { setTimeout as delay } from "node:timers/promises";

export const USER_AGENT = process.env.SOURCE_USER_AGENT || "midterms.online/1.0 (https://midterms.online/about)";
/** Bounded retries; errors omit query strings, which may contain API credentials. */
export async function sourceFetch(url: string | URL, init: RequestInit = {}, attempts = 4): Promise<Response> {
  const parsed = new URL(url);
  for (let attempt = 0; attempt < attempts; attempt++) {
    const response = await fetch(parsed, { ...init, headers: { "User-Agent": USER_AGENT, ...init.headers }, signal: init.signal ?? AbortSignal.timeout(120_000) });
    if (response.ok || response.status === 304) return response;
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === attempts - 1) {
      throw new Error(`${parsed.hostname}${parsed.pathname}: HTTP ${response.status}`);
    }
    const retry = Number(response.headers.get("retry-after"));
    await response.body?.cancel();
    await delay(Math.min(60_000, retry > 0 ? retry * 1000 : 1000 * 2 ** attempt));
  }
  throw new Error("Source unavailable");
}
