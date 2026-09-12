import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { register } from "@/instrumentation";

// plan.md "Admin login": the app refuses to boot without a 24-character ADMIN_PASSWORD.
// Next only logs a failed register() and keeps serving 500s, so register() exits itself.

let exit: ReturnType<typeof vi.spyOn>;
let logError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
  exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
  logError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("instrumentation register()", () => {
  it("exits with code 1 when ADMIN_PASSWORD is shorter than 24 characters", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "only-twenty-three-chars");
    await register();
    expect(exit).toHaveBeenCalledWith(1);
    expect(logError).toHaveBeenCalledWith("Refusing to start: ADMIN_PASSWORD must be at least 24 characters.");
  });

  it("exits with code 1 when ADMIN_PASSWORD is missing", async () => {
    vi.stubEnv("ADMIN_PASSWORD", undefined);
    await register();
    expect(exit).toHaveBeenCalledWith(1);
    expect(logError).toHaveBeenCalledWith("Refusing to start: ADMIN_PASSWORD is not set.");
  });

  it("starts with a 24-character password", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "exactly-twenty-four-char");
    await register();
    expect(exit).not.toHaveBeenCalled();
  });

  it("does nothing outside the Node.js runtime", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    vi.stubEnv("ADMIN_PASSWORD", "short");
    await register();
    expect(exit).not.toHaveBeenCalled();
  });
});
