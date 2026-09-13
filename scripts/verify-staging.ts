import assert from "node:assert/strict";
import { signSession } from "../lib/admin-auth";
import { writeFile } from "node:fs/promises";
const base = "http://127.0.0.1:3001";
const cookie = `admin_session=${signSession(Date.now() + 3600_000)}`;
const session = await fetch(`${base}/api/admin/session`, {
  headers: { cookie },
});
assert.equal(session.status, 200);
assert.equal((await fetch(`${base}/api/admin/session`)).status, 401);
assert.equal(
  (await fetch(`${base}/api/admin/update`, { method: "POST" })).status,
  401,
);
const get = async () => {
  const r = await fetch(`${base}/api/live`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get("cache-control") ?? "", /s-maxage=10/);
  return r.json();
};
const initial = await get();
assert.ok(initial.replay);
const race = initial.races.find((r: { raceId: string }) => r.raceId === "S-GA");
assert.ok([702512, 702513].includes(race.totalVotes));
async function post(
  fields: Record<string, string>,
  extra: [string, string][] = [],
) {
  const form = new URLSearchParams(fields);
  for (const [k, v] of extra) form.append(k, v);
  const r = await fetch(`${base}/api/admin/update`, {
    method: "POST",
    redirect: "manual",
    headers: {
      cookie,
      origin: base,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: form,
  });
  assert.equal(r.status, 303, await r.text());
  assert.equal(r.headers.get("cache-control"), "no-store");
}
await post({ operation: "mode", mode: "live" });
const rows = race.candidates as { id: string; votes: number; name: string }[];
await post(
  {
    operation: "manual",
    raceId: "S-GA",
    sourceUrl:
      "https://results.sos.ga.gov/results/public/Georgia/elections/06162026GeneralPrimaryRunoff",
    reportingPct: "",
  },
  rows.flatMap((c) => [
    ["candidateId", c.id],
    [`votes:${c.id}`, String(c.id === race.leaderId ? 390173 : 312339)],
  ]),
);
await post({
  operation: "call",
  raceId: "S-GA",
  candidateId: race.leaderId,
  calledBy: "Staging replay verification",
  calledUrl:
    "https://results.sos.ga.gov/results/public/Georgia/elections/06162026GeneralPrimaryRunoff",
  calledAt: new Date().toISOString(),
});
await new Promise((r) => setTimeout(r, 6000));
const current = await get();
const updated = current.races.find(
  (r: { raceId: string }) => r.raceId === "S-GA",
);
assert.equal(updated.totalVotes, 702512);
assert.equal(updated.reportingPct, null);
assert.equal(updated.call.by, "Staging replay verification");
const admin = await fetch(`${base}/admin/race/S-GA`, { headers: { cookie } });
assert.equal(admin.status, 200);
assert.match(await admin.text(), /Votes decreased/);
const denied = await fetch(`${base}/admin/race/S-GA`, { redirect: "manual" });
assert.equal(denied.status, 307);
assert.ok(!(await denied.text()).includes("Vote totals"));
const wrongOrigin = await fetch(`${base}/api/admin/update`, {
  method: "POST",
  headers: {
    cookie,
    origin: "https://example.net",
    "content-type": "application/x-www-form-urlencoded",
  },
  body: "operation=mode&mode=pre",
});
assert.equal(wrongOrigin.status, 403);
for (const path of [
  "/race/not-a-race",
  "/group/INVALID",
  "/this-page-does-not-exist",
]) {
  const r = await fetch(base + path);
  assert.equal(r.status, 404);
  assert.ok(!/s-maxage=[1-9]/.test(r.headers.get("cache-control") ?? ""));
}
const lookup = await fetch(base + "/api/lookup", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ address: "30 W Pershing Rd, Kansas City, MO 64108" }),
});
assert.equal(lookup.status, 200);
assert.equal((await lookup.json()).house, "H-MO-05");
await writeFile(
  ".cache/staging-verification.json",
  JSON.stringify(
    {
      at: new Date().toISOString(),
      totalVotes: updated.totalVotes,
      call: updated.call.by,
      checks: [
        "authentication",
        "origin validation",
        "manual correction",
        "source/call",
        "reporting null",
        "admin correction flag",
        "uncached invalid URLs",
        "production district lookup",
      ],
    },
    null,
    2,
  ),
);
console.log(
  "Staging authentication, manual correction, call, source, flags, cache and production lookup checks passed.",
);
