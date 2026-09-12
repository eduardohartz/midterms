import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

// Admin login: the only auth code in the app (plan.md "Admin login").
// One password from ADMIN_PASSWORD, no username, no accounts. A session is an
// HMAC-signed cookie, and requireAdmin() is the one guard.

export const ADMIN_SESSION_COOKIE = "admin_session";
export const SESSION_LIFETIME_MS = 12 * 60 * 60 * 1000;
export const LOGIN_MAX_FAILURES = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 24;

/**
 * Returns ADMIN_PASSWORD, or throws if it is missing or shorter than 24
 * characters. instrumentation.ts calls this when the server starts, so the app
 * refuses to boot with a weak password. Nothing calls it at import time, so
 * `next build` works without the variable.
 */
export function getAdminPassword(): string {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("ADMIN_PASSWORD is not set.");
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  return password;
}

function sha256(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * True when input is the admin password. Both sides are hashed first so
 * timingSafeEqual always compares two 32-byte buffers.
 */
export function checkPassword(input: string): boolean {
  return timingSafeEqual(sha256(input), sha256(getAdminPassword()));
}

// The key is derived from the password, so changing ADMIN_PASSWORD ends every session.
function sessionHmac(expiresAtMs: number): Buffer {
  const key = sha256(`admin-session:${getAdminPassword()}`);
  return createHmac("sha256", key).update(String(expiresAtMs)).digest();
}

/** Cookie value for a session that ends at expiresAtMs: "<expiresAtMs>.<hmac in hex>". */
export function signSession(expiresAtMs: number): string {
  return `${expiresAtMs}.${sessionHmac(expiresAtMs).toString("hex")}`;
}

// Milliseconds with no leading zero, a dot, then a 32-byte HMAC as lowercase hex.
const SESSION_FORMAT = /^([1-9][0-9]{0,15})\.([0-9a-f]{64})$/;

/** True when value is an unexpired session signed with the current password. Bad input returns false. */
export function verifySession(value: string | undefined): boolean {
  const match = value ? SESSION_FORMAT.exec(value) : null;
  if (!match) return false;
  const expiresAtMs = Number(match[1]);
  if (!Number.isSafeInteger(expiresAtMs) || expiresAtMs <= Date.now()) return false;
  const given = Buffer.from(match[2], "hex");
  const expected = sessionHmac(expiresAtMs);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

const SESSION_COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "strict", path: "/" } as const;

/** Sets a 12-hour session cookie. Only works in a server action or route handler. */
export async function startAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, signSession(Date.now() + SESSION_LIFETIME_MS), {
    ...SESSION_COOKIE_OPTIONS,
    maxAge: SESSION_LIFETIME_MS / 1000,
  });
}

/** Clears the session cookie. Only works in a server action or route handler. */
export async function endAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, "", { ...SESSION_COOKIE_OPTIONS, maxAge: 0 });
}

/**
 * The one guard: checks the admin_session cookie.
 *
 * - Layouts, pages and server actions: `await requireAdmin();` redirects to
 *   /admin/login when the session is missing, tampered with or expired.
 * - /api/admin route handlers: `const denied = await requireAdmin("api");
 *   if (denied) return denied;` gets a 401 JSON response on failure and null
 *   on success.
 *
 * It is the first statement of every layout and page under
 * app/admin/(protected)/, of every admin server action, and of every
 * /api/admin handler. Pages need their own call because Next renders a page
 * alongside its layouts: a layout's check doesn't keep the page out of the
 * RSC payload. The same goes for templates, server-rendered loading and
 * not-found files, and generateMetadata. tests/admin-guard.test.ts enforces
 * all of this.
 */
export function requireAdmin(): Promise<void>;
export function requireAdmin(mode: "api"): Promise<Response | null>;
export async function requireAdmin(mode?: "api"): Promise<Response | null | void> {
  const cookieStore = await cookies();
  if (verifySession(cookieStore.get(ADMIN_SESSION_COOKIE)?.value)) {
    return mode === "api" ? null : undefined;
  }
  if (mode === "api") {
    return Response.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  redirect("/admin/login");
}

/**
 * The client IP for the login limit. Server actions can't see the socket, so
 * this reads request headers, in order:
 * 1. CF-Connecting-IP. Cloudflare sets it on every production request (web
 *    has no public port; all traffic arrives through cloudflared).
 * 2. The first X-Forwarded-For entry. When a request has no X-Forwarded-For,
 *    Next fills it with the socket address, so this is the socket fallback.
 * 3. X-Real-IP, then "unknown".
 * Without Cloudflare in front, a client can send its own X-Forwarded-For, so
 * the per-IP limit is only reliable behind Cloudflare.
 */
export function clientIp(requestHeaders: Pick<Headers, "get">): string {
  const cloudflare = requestHeaders.get("cf-connecting-ip")?.trim();
  if (cloudflare) return cloudflare;
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return requestHeaders.get("x-real-ip")?.trim() || "unknown";
}

export type LoginResult = "ok" | "wrong-password" | "too-many-attempts";

// Times of recent failed logins, per client IP. Memory is enough because web
// runs as a single instance. It is parked on globalThis so there is exactly
// one counter per process, even if a bundler loads this module twice.
const globalForLogin = globalThis as unknown as { adminFailedLogins?: Map<string, number[]> };
const failedLogins = (globalForLogin.adminFailedLogins ??= new Map<string, number[]>());

/**
 * Checks one login attempt against the brute-force limit, then the password.
 * After 5 failed attempts from an IP within 15 minutes, every attempt from
 * that IP is refused, even with the right password, until the oldest of those
 * failures is 15 minutes old. A successful login clears the IP's failures.
 */
export function attemptLogin(ip: string, password: string): LoginResult {
  const now = Date.now();
  // Forget failures older than the window, for every IP, so the map stays small.
  for (const [key, times] of failedLogins) {
    const recent = times.filter((time) => now - time < LOGIN_WINDOW_MS);
    if (recent.length > 0) failedLogins.set(key, recent);
    else failedLogins.delete(key);
  }
  const failures = failedLogins.get(ip) ?? [];
  if (failures.length >= LOGIN_MAX_FAILURES) return "too-many-attempts";
  if (!checkPassword(password)) {
    failedLogins.set(ip, [...failures, now]);
    return "wrong-password";
  }
  failedLogins.delete(ip);
  return "ok";
}
