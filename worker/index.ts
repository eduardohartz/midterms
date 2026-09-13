import { Cron } from "croner";
import { prisma } from "../lib/db";
import { JOB_INTERVALS, jobInterval, type JobName } from "../lib/job-specs";
import { runJob, closeJobLocks } from "./run-job";
import { updateMarkets } from "./jobs/markets";
import { updatePolls } from "./jobs/polls";
import { updateResults } from "./jobs/results";
import { importEfile } from "./jobs/fec-efile-ie";
import { crawlUpstream } from "./jobs/fec-upstream";
import { rebuildAttribution } from "./jobs/attribution";
import { importCandidates } from "./jobs/fec-bulk";
import { importCommittees, importSupport } from "./jobs/fec-support";
import { enrichCandidates } from "./jobs/enrich";
import { importReportingDates } from "./jobs/reporting-dates";
import { backupDatabase } from "./jobs/backup";
const jobs: Record<JobName, () => Promise<unknown>> = {
  markets: updateMarkets,
  polls: updatePolls,
  results: updateResults,
  efile: importEfile,
  upstream: crawlUpstream,
  attribution: rebuildAttribution,
  bulk: async () => {
    await importCandidates();
    await importCommittees();
    await importSupport();
    return rebuildAttribution();
  },
  enrich: enrichCandidates,
  reporting: importReportingDates,
  backup: backupDatabase,
};
if (process.env.REPLAY_MODE === "true") {
  if (!new URL(process.env.DATABASE_URL!).pathname.endsWith("_replay"))
    throw Error("REPLAY_MODE requires an isolated _replay database");
  for (const name of [
    "markets",
    "polls",
    "efile",
    "upstream",
    "bulk",
    "enrich",
    "reporting",
  ] as JobName[])
    jobs[name] = async () => "External import disabled in isolated replay";
}
const single = process.argv[2];
if (single) {
  if (!(single in jobs)) throw Error(`Unknown job ${single}`);
  const ok = await runJob(single as JobName, jobs[single as JobName]);
  await prisma.$disconnect();
  await closeJobLocks();
  if (!ok) process.exitCode = 1;
} else {
  const running = new Map<JobName, Promise<unknown>>(),
    next = new Map<JobName, number>(),
    failures = new Map<JobName, number>();
  let shutting = false,
    ticking = false;
  const startedAt = new Date().toISOString();
  await prisma.setting.upsert({
    where: { key: "workerStartedAt" },
    create: { key: "workerStartedAt", value: startedAt },
    update: { value: startedAt },
  });
  const last = await prisma.$queryRaw<
    { job: JobName; last: Date }[]
  >`SELECT job,MAX("finishedAt") AS last FROM "JobRun" WHERE ok=true GROUP BY job`;
  for (const row of last)
    next.set(row.job, row.last.valueOf() + JOB_INTERVALS[row.job]);
  const tick = async () => {
    if (ticking || shutting) return;
    ticking = true;
    try {
      const now = Date.now();
      await prisma.setting.upsert({
        where: { key: "workerHeartbeat" },
        create: { key: "workerHeartbeat", value: new Date(now).toISOString() },
        update: { value: new Date(now).toISOString() },
      });
      const live =
        (await prisma.setting.findUnique({ where: { key: "mode" } }))?.value ===
        "live";
      const requests = await prisma.setting.findMany({
        where: { key: { startsWith: "run:" } },
      });
      for (const name of Object.keys(jobs) as JobName[]) {
        if (running.has(name) || (name === "results" && !live)) continue;
        const request = requests.find((r) => r.key === `run:${name}`);
        const due = (next.get(name) ?? 0) <= now;
        if (!request && !due) continue;
        if (request)
          await prisma.setting.deleteMany({
            where: { key: request.key, value: request.value },
          });
        next.set(name, now + jobInterval(name, live));
        const task = runJob(name, jobs[name])
          .then((ok) => {
            const attempts = ok ? 0 : (failures.get(name) ?? 0) + 1;
            failures.set(name, attempts);
            next.set(
              name,
              (ok ? now : Date.now()) +
                (ok
                  ? jobInterval(name, live)
                  : Math.min(
                      jobInterval(name, live),
                      30_000 * 2 ** Math.min(attempts, 8),
                    )),
            );
          })
          .catch((e) =>
            console.error(
              `${name}: worker persistence failure`,
              e instanceof Error ? e.name : "Error",
            ),
          )
          .finally(() => running.delete(name));
        running.set(name, task);
      }
    } catch (error) {
      console.error(
        "Worker tick failed",
        error instanceof Error ? error.name : "Error",
      );
    } finally {
      ticking = false;
    }
  };
  const nightly = new Cron("0 3 * * *", { timezone: "UTC" }, async () => {
    await prisma.setting.upsert({
      where: { key: "run:backup" },
      create: { key: "run:backup", value: new Date().toISOString() },
      update: { value: new Date().toISOString() },
    });
  });
  await tick();
  const cron = new Cron("*/5 * * * * *", { protect: true }, tick);
  const stop = async () => {
    if (shutting) return;
    shutting = true;
    cron.stop();
    nightly.stop();
    console.log("Finishing running jobs before shutdown");
    const timeout = setTimeout(() => process.exit(1), 25_000);
    await Promise.allSettled(running.values());
    clearTimeout(timeout);
    await prisma.$disconnect();
    await closeJobLocks();
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
