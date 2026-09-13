import assert from "node:assert/strict";
import { signSession } from "../lib/admin-auth";
const base = "http://127.0.0.1:3001",
  cookie = `admin_session=${signSession(Date.now() + 3600_000)}`;
const data = await (await fetch(base + "/api/live")).json();
const race = data.races.find((r: { raceId: string }) => r.raceId === "S-GA");
async function post(form: URLSearchParams) {
  const r = await fetch(base + "/api/admin/update", {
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
}
await post(new URLSearchParams({ operation: "uncall", raceId: "S-GA" }));
const manual = new URLSearchParams({
  operation: "manual",
  raceId: "S-GA",
  sourceUrl:
    "https://results.sos.ga.gov/results/public/Georgia/elections/06162026GeneralPrimaryRunoff",
  reportingPct: "100",
});
for (const c of race.candidates) {
  manual.append("candidateId", c.id);
  manual.append(
    `votes:${c.id}`,
    String(c.name === "Mike Collins" ? 390174 : 312339),
  );
}
await post(manual);
await post(new URLSearchParams({ operation: "clear-flag", raceId: "S-GA" }));
await post(new URLSearchParams({ operation: "resume-feed", raceId: "S-GA" }));
console.log(
  "Test call retracted, source totals restored, correction flag cleared and feed resumed.",
);
