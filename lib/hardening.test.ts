import { it, expect, vi } from "vitest";
import { healthIssues, JOB_INTERVALS } from "./job-specs";
import { snapshotCache } from "./snapshot-cache";
import { limitedBody } from "./request-body";
it("health turns red within three minutes without a worker heartbeat", () => {
  const now = 1_000_000;
  const data = {
    now,
    startedAt: now - 200_000,
    heartbeat: now - 180_001,
    lastSuccess: Object.fromEntries(
      Object.keys(JOB_INTERVALS).map((k) => [k, now]),
    ),
    live: true,
  };
  expect(healthIssues(data)).toContain(
    "Worker heartbeat is missing or older than three minutes",
  );
  expect(healthIssues({ ...data, heartbeat: now })).toEqual([]);
});
it("health flags jobs even while the heartbeat is current", () => {
  const now = 1_000_000;
  expect(
    healthIssues({
      now,
      startedAt: 1,
      heartbeat: now,
      lastSuccess: { markets: now - 46_000 },
      live: true,
    }).some((s) => s.includes("markets")),
  ).toBe(true);
});
it("coalesces concurrent origin snapshot requests", async () => {
  const load = vi.fn(async () => ({ ok: true }));
  const get = snapshotCache(load, 1000);
  const values = await Promise.all(Array.from({ length: 100 }, () => get()));
  expect(load).toHaveBeenCalledTimes(1);
  expect(values.every((v) => v.ok)).toBe(true);
});
it("limits chunked request bodies without trusting Content-Length", async () => {
  const body = new ReadableStream({
    start(c) {
      c.enqueue(new TextEncoder().encode("x".repeat(2000)));
      c.close();
    },
  });
  const r = new Request("http://localhost", {
    method: "POST",
    body,
    duplex: "half",
  } as RequestInit);
  await expect(limitedBody(r, 1000)).rejects.toThrow();
});
