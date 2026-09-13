import { cookies, headers } from "next/headers";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ProtectedAdminLayout from "@/app/admin/(protected)/layout";
import AdminDashboardPage from "@/app/admin/(protected)/page";
import { signIn } from "@/app/admin/login/actions";
import { POST as logout } from "@/app/admin/logout/route";
import { GET as getSession } from "@/app/api/admin/session/route";
import { ADMIN_SESSION_COOKIE, SESSION_LIFETIME_MS, signSession, verifySession } from "@/lib/admin-auth";
import nextConfig from "@/next.config";

// Runs the admin routes' own code with next/headers replaced by a fake request:
// a cookie jar that records what gets set, and request headers with a client IP.
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

const PASSWORD = "correct horse battery staple 2026";
const T = Date.UTC(2026, 9, 1, 12, 0, 0);
const COOKIE_FLAGS = { httpOnly: true, secure: true, sameSite: "strict", path: "/" };

beforeEach(() => {
  vi.stubEnv("ADMIN_PASSWORD", PASSWORD);
  vi.useFakeTimers({ now: T });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

/** Sets up the fake request. Returns the spy that records cookies the code sets. */
function fakeRequest({ session, ip = "203.0.113.10" }: { session?: string; ip?: string } = {}) {
  const set = vi.fn();
  const store = {
    get: (name: string) => (name === ADMIN_SESSION_COOKIE && session !== undefined ? { name, value: session } : undefined),
    set,
  };
  vi.mocked(cookies).mockResolvedValue(store as unknown as Awaited<ReturnType<typeof cookies>>);
  vi.mocked(headers).mockResolvedValue(
    new Headers({ "cf-connecting-ip": ip }) as unknown as Awaited<ReturnType<typeof headers>>,
  );
  return set;
}

function passwordForm(password?: string): FormData {
  const form = new FormData();
  if (password !== undefined) form.set("password", password);
  return form;
}

const redirectTo = (path: string) => ({ digest: expect.stringContaining(`;${path};`) });

vi.mock("@/lib/db", () => ({ prisma: {
  race: { findMany: vi.fn(async () => []) },
  setting: { findUnique: vi.fn(async () => null) },
  jobRun: { findMany: vi.fn(async () => []) },
  raceStatus: { findMany: vi.fn(async () => []) },
} }));

describe("/admin/login server action", () => {
  it('says "That password did not match. Try again." and sets no cookie for a wrong or missing password', async () => {
    const set = fakeRequest({ ip: "203.0.113.1" });
    expect(await signIn(null, passwordForm("hunter2"))).toBe("That password did not match. Try again.");
    expect(await signIn(null, passwordForm())).toBe("That password did not match. Try again.");
    expect(set).not.toHaveBeenCalled();
  });

  it("refuses the 6th attempt within 15 minutes, even with the right password", async () => {
    const set = fakeRequest({ ip: "203.0.113.2" });
    for (let i = 0; i < 5; i++) expect(await signIn(null, passwordForm("wrong"))).toBe("That password did not match. Try again.");
    expect(await signIn(null, passwordForm(PASSWORD))).toBe("Too many attempts. Try again in 15 minutes.");
    expect(set).not.toHaveBeenCalled();

    // Another client is not affected.
    fakeRequest({ ip: "203.0.113.3" });
    expect(await signIn(null, passwordForm("wrong"))).toBe("That password did not match. Try again.");
  });

  it("sets a 12-hour session cookie and redirects to /admin for the right password", async () => {
    const set = fakeRequest({ ip: "203.0.113.4" });
    await expect(signIn(null, passwordForm(PASSWORD))).rejects.toMatchObject(redirectTo("/admin"));
    expect(set).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledWith(ADMIN_SESSION_COOKIE, signSession(T + SESSION_LIFETIME_MS), {
      ...COOKIE_FLAGS,
      maxAge: 12 * 60 * 60,
    });
    expect(verifySession(set.mock.calls[0][1])).toBe(true);
  });
});

describe("app/admin/(protected)/layout.tsx", () => {
  it("redirects to /admin/login without a cookie", async () => {
    fakeRequest();
    await expect(ProtectedAdminLayout({ children: "dashboard" })).rejects.toMatchObject(redirectTo("/admin/login"));
  });

  it("renders the page with a valid session", async () => {
    fakeRequest({ session: signSession(T + SESSION_LIFETIME_MS) });
    expect(await ProtectedAdminLayout({ children: "dashboard" })).toBe("dashboard");
  });

  it("rejects a tampered or expired cookie", async () => {
    const valid = signSession(T + SESSION_LIFETIME_MS);
    const [expiresAt, hmac] = valid.split(".");
    for (const session of [`${Number(expiresAt) + 1}.${hmac}`, `${expiresAt}.${"0".repeat(64)}`, signSession(T - 1)]) {
      fakeRequest({ session });
      await expect(ProtectedAdminLayout({ children: "dashboard" })).rejects.toMatchObject(redirectTo("/admin/login"));
    }
    fakeRequest({ session: valid });
    vi.setSystemTime(T + SESSION_LIFETIME_MS);
    await expect(ProtectedAdminLayout({ children: "dashboard" })).rejects.toMatchObject(redirectTo("/admin/login"));
  });

  it("logs out existing sessions when ADMIN_PASSWORD changes", async () => {
    fakeRequest({ session: signSession(T + SESSION_LIFETIME_MS) });
    vi.stubEnv("ADMIN_PASSWORD", "a different admin password, rotated");
    await expect(ProtectedAdminLayout({ children: "dashboard" })).rejects.toMatchObject(redirectTo("/admin/login"));
  });
});

describe("app/admin/(protected)/page.tsx", () => {
  // Next renders the page alongside the layout, so the page must refuse on its own.
  it("redirects to /admin/login without a valid cookie", async () => {
    for (const session of [undefined, signSession(T - 1)]) {
      fakeRequest({ session });
      await expect(AdminDashboardPage()).rejects.toMatchObject(redirectTo("/admin/login"));
    }
  });

  it("renders with a valid session", async () => {
    fakeRequest({ session: signSession(T + SESSION_LIFETIME_MS) });
    await expect(AdminDashboardPage()).resolves.toBeTruthy();
  });
});

describe("POST /admin/logout", () => {
  it("clears the cookie and redirects (303) to /admin/login", async () => {
    const set = fakeRequest({ session: signSession(T + SESSION_LIFETIME_MS) });
    const response = await logout();
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/admin/login");
    expect(set).toHaveBeenCalledWith(ADMIN_SESSION_COOKIE, "", { ...COOKIE_FLAGS, maxAge: 0 });
  });
});

describe("GET /api/admin/session", () => {
  it("answers 401 JSON without a valid session", async () => {
    for (const session of [undefined, "garbage", signSession(T - 1)]) {
      fakeRequest({ session });
      const response = await getSession();
      expect(response.status).toBe(401);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(await response.json()).toEqual({ error: "Unauthorized" });
    }
  });

  it('answers {"ok":true} with a valid session', async () => {
    fakeRequest({ session: signSession(T + SESSION_LIFETIME_MS) });
    const response = await getSession();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });
});

describe("Cache-Control: no-store on admin responses", () => {
  it("is set by next.config.ts for every /admin and /api/admin path, and nothing else", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const noStore = rules.filter((rule) =>
      rule.headers.some((h) => h.key.toLowerCase() === "cache-control" && h.value === "no-store"),
    );
    // Next matches header sources with this same helper (server/lib/router-utils/filesystem.js).
    const covered = (path: string) => noStore.some((rule) => getPathMatch(rule.source, { strict: true })(path) !== false);
    for (const path of ["/admin", "/admin/login", "/admin/logout", "/api/admin", "/api/admin/session", "/api/admin/a/b"]) {
      expect(covered(path), path).toBe(true);
    }
    for (const path of ["/", "/administrator", "/state/tx", "/race/H-TX-28", "/api/live", "/api/administrators"]) {
      expect(covered(path), path).toBe(false);
    }
  });
});
