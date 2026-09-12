import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADMIN_SESSION_COOKIE,
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_MS,
  SESSION_LIFETIME_MS,
  attemptLogin,
  checkPassword,
  clientIp,
  getAdminPassword,
  requireAdmin,
  signSession,
  verifySession,
} from "@/lib/admin-auth";

// Wrap timingSafeEqual in a spy so the tests can see what gets compared.
vi.mock("node:crypto", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:crypto")>();
  return { ...actual, timingSafeEqual: vi.fn(actual.timingSafeEqual) };
});
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));

const PASSWORD = "correct horse battery staple 2026";
const OTHER_PASSWORD = "a different admin password, rotated";
const T = Date.UTC(2026, 9, 1, 12, 0, 0); // an arbitrary fixed "now"

const sha256 = (value: string) => createHash("sha256").update(value).digest();

beforeEach(() => {
  vi.stubEnv("ADMIN_PASSWORD", PASSWORD);
  vi.useFakeTimers({ now: T });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

function withSessionCookie(value: string | undefined) {
  const store = {
    get: (name: string) => (name === ADMIN_SESSION_COOKIE && value !== undefined ? { name, value } : undefined),
  };
  vi.mocked(cookies).mockResolvedValue(store as unknown as Awaited<ReturnType<typeof cookies>>);
}

describe("getAdminPassword", () => {
  it("throws when ADMIN_PASSWORD is missing or empty", () => {
    vi.stubEnv("ADMIN_PASSWORD", undefined);
    expect(() => getAdminPassword()).toThrow("ADMIN_PASSWORD is not set.");
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(() => getAdminPassword()).toThrow("ADMIN_PASSWORD is not set.");
  });

  it("throws when ADMIN_PASSWORD is shorter than 24 characters, without echoing it", () => {
    const short = "only-twenty-three-chars";
    expect(short).toHaveLength(23);
    vi.stubEnv("ADMIN_PASSWORD", short);
    let message = "";
    try {
      getAdminPassword();
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain("ADMIN_PASSWORD must be at least 24 characters.");
    expect(message).not.toContain(short);
  });

  it("returns a password of 24 or more characters", () => {
    vi.stubEnv("ADMIN_PASSWORD", "x".repeat(24));
    expect(getAdminPassword()).toBe("x".repeat(24));
    vi.stubEnv("ADMIN_PASSWORD", PASSWORD);
    expect(getAdminPassword()).toBe(PASSWORD);
  });
});

describe("checkPassword", () => {
  it("accepts only the exact password", () => {
    expect(checkPassword(PASSWORD)).toBe(true);
    for (const guess of ["", "wrong", PASSWORD.slice(0, -1), `${PASSWORD} `, PASSWORD.toUpperCase(), "x".repeat(10_000)]) {
      expect(checkPassword(guess)).toBe(false);
    }
  });

  it("compares sha256(input) with sha256(ADMIN_PASSWORD) using timingSafeEqual", () => {
    checkPassword("a guess");
    expect(timingSafeEqual).toHaveBeenCalledTimes(1);
    expect(timingSafeEqual).toHaveBeenCalledWith(sha256("a guess"), sha256(PASSWORD));
  });

  it("uses the current ADMIN_PASSWORD", () => {
    vi.stubEnv("ADMIN_PASSWORD", OTHER_PASSWORD);
    expect(checkPassword(PASSWORD)).toBe(false);
    expect(checkPassword(OTHER_PASSWORD)).toBe(true);
  });
});

describe("session cookie", () => {
  const expiresAt = T + SESSION_LIFETIME_MS;

  it('is "<expiresAtMs>.<hmac>" with hmac = HMAC-SHA256(sha256("admin-session:" + password), expiresAtMs)', () => {
    const key = sha256(`admin-session:${PASSWORD}`);
    const hmac = createHmac("sha256", key).update(String(expiresAt)).digest("hex");
    expect(signSession(expiresAt)).toBe(`${expiresAt}.${hmac}`);
  });

  it("verifies a valid session", () => {
    expect(verifySession(signSession(expiresAt))).toBe(true);
  });

  it("compares the HMAC with timingSafeEqual on equal-length buffers", () => {
    verifySession(signSession(expiresAt));
    expect(timingSafeEqual).toHaveBeenCalledTimes(1);
    const [given, expected] = vi.mocked(timingSafeEqual).mock.calls[0] as [Buffer, Buffer];
    expect(given).toHaveLength(32);
    expect(expected).toHaveLength(32);
  });

  it("rejects a tampered HMAC", () => {
    const value = signSession(expiresAt);
    const last = value.at(-1) === "0" ? "1" : "0";
    expect(verifySession(value.slice(0, -1) + last)).toBe(false);
    expect(verifySession(`${expiresAt}.${"0".repeat(64)}`)).toBe(false);
  });

  it("rejects a tampered expiry", () => {
    const hmac = signSession(expiresAt).split(".")[1];
    expect(verifySession(`${expiresAt + 1}.${hmac}`)).toBe(false);
    expect(verifySession(`${expiresAt + 24 * 60 * 60 * 1000}.${hmac}`)).toBe(false);
  });

  it("rejects an expired session", () => {
    const value = signSession(expiresAt);
    vi.setSystemTime(expiresAt - 1);
    expect(verifySession(value)).toBe(true);
    vi.setSystemTime(expiresAt);
    expect(verifySession(value)).toBe(false);
    expect(verifySession(signSession(T - 1))).toBe(false);
  });

  it("rejects malformed values without throwing", () => {
    const hmac = signSession(expiresAt).split(".")[1];
    const malformed = [
      undefined,
      "",
      "garbage",
      String(expiresAt),
      `${expiresAt}.`,
      `.${hmac}`,
      `${expiresAt}.${hmac.slice(0, 63)}`,
      `${expiresAt}.${hmac}0`,
      `${expiresAt}.${hmac.toUpperCase()}`,
      `${expiresAt}.${hmac}.${hmac}`,
      `0${expiresAt}.${hmac}`,
      `-${expiresAt}.${hmac}`,
      `${expiresAt}.0.${hmac}`,
      `1e13.${hmac}`,
      `${"9".repeat(17)}.${hmac}`,
      `${expiresAt}.${"z".repeat(64)}`,
      `${expiresAt} .${hmac}`,
      `${expiresAt}.${Buffer.from(hmac, "hex").toString("base64")}`,
    ];
    for (const value of malformed) {
      expect(verifySession(value), String(value)).toBe(false);
    }
  });

  it("rejects a session signed under a different password", () => {
    const value = signSession(expiresAt);
    vi.stubEnv("ADMIN_PASSWORD", OTHER_PASSWORD);
    expect(verifySession(value)).toBe(false);
    vi.stubEnv("ADMIN_PASSWORD", PASSWORD);
    expect(verifySession(value)).toBe(true);
  });
});

describe("requireAdmin", () => {
  const toLogin = { digest: expect.stringContaining(";/admin/login;") };

  it("redirects pages and server actions to /admin/login without a valid session", async () => {
    withSessionCookie(undefined);
    await expect(requireAdmin()).rejects.toMatchObject(toLogin);
    withSessionCookie("garbage");
    await expect(requireAdmin()).rejects.toMatchObject(toLogin);
    withSessionCookie(signSession(T - 1));
    await expect(requireAdmin()).rejects.toMatchObject(toLogin);
  });

  it("lets pages and server actions through with a valid session", async () => {
    withSessionCookie(signSession(T + 60_000));
    await expect(requireAdmin()).resolves.toBeUndefined();
  });

  it("returns a 401 JSON response for /api/admin without a valid session", async () => {
    for (const value of [undefined, "garbage", signSession(T - 1)]) {
      withSessionCookie(value);
      const denied = await requireAdmin("api");
      expect(denied?.status).toBe(401);
      expect(denied?.headers.get("cache-control")).toBe("no-store");
      expect(await denied?.json()).toEqual({ error: "Unauthorized" });
    }
  });

  it("returns null for /api/admin with a valid session", async () => {
    withSessionCookie(signSession(T + 60_000));
    await expect(requireAdmin("api")).resolves.toBeNull();
  });
});

describe("clientIp", () => {
  it("prefers CF-Connecting-IP", () => {
    const headers = new Headers({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "10.0.0.1", "x-real-ip": "10.0.0.2" });
    expect(clientIp(headers)).toBe("203.0.113.7");
  });

  it("falls back to the first X-Forwarded-For entry, then X-Real-IP, then unknown", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": " 198.51.100.2 , 10.0.0.1", "x-real-ip": "10.0.0.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.3" }))).toBe("198.51.100.3");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

// The limiter's state lives for the whole test file, so each test uses its own IPs.
describe("attemptLogin (brute-force limit)", () => {
  function failTimes(ip: string, count: number) {
    for (let i = 0; i < count; i++) expect(attemptLogin(ip, "wrong")).toBe("wrong-password");
  }

  it("refuses the 6th attempt after 5 failures", () => {
    expect(LOGIN_MAX_FAILURES).toBe(5);
    failTimes("192.0.2.1", 5);
    expect(attemptLogin("192.0.2.1", "wrong")).toBe("too-many-attempts");
  });

  it("refuses the correct password while locked, without checking it", () => {
    failTimes("192.0.2.2", 5);
    vi.mocked(timingSafeEqual).mockClear();
    expect(attemptLogin("192.0.2.2", PASSWORD)).toBe("too-many-attempts");
    expect(timingSafeEqual).not.toHaveBeenCalled();
  });

  it("unlocks once the 15-minute window passes", () => {
    expect(LOGIN_WINDOW_MS).toBe(15 * 60 * 1000);
    failTimes("192.0.2.3", 5);
    vi.advanceTimersByTime(LOGIN_WINDOW_MS - 1);
    expect(attemptLogin("192.0.2.3", PASSWORD)).toBe("too-many-attempts");
    vi.advanceTimersByTime(1);
    expect(attemptLogin("192.0.2.3", PASSWORD)).toBe("ok");
  });

  it("only counts failures from the last 15 minutes", () => {
    failTimes("192.0.2.4", 4);
    vi.advanceTimersByTime(LOGIN_WINDOW_MS);
    failTimes("192.0.2.4", 5);
    expect(attemptLogin("192.0.2.4", PASSWORD)).toBe("too-many-attempts");
  });

  it("keeps each IP separate", () => {
    failTimes("192.0.2.5", 5);
    expect(attemptLogin("192.0.2.6", "wrong")).toBe("wrong-password");
    expect(attemptLogin("192.0.2.6", PASSWORD)).toBe("ok");
    expect(attemptLogin("192.0.2.5", PASSWORD)).toBe("too-many-attempts");
  });

  it("clears an IP's failures after a successful login", () => {
    failTimes("192.0.2.7", 4);
    expect(attemptLogin("192.0.2.7", PASSWORD)).toBe("ok");
    failTimes("192.0.2.7", 5);
    expect(attemptLogin("192.0.2.7", "wrong")).toBe("too-many-attempts");
  });
});
