import { prisma } from "@/lib/db";
import { healthIssues, type JobName } from "@/lib/job-specs";
export async function GET() {
  try {
    const settings = await prisma.setting.findMany({
      where: { key: { in: ["mode", "workerHeartbeat", "workerStartedAt"] } },
    });
    const get = (key: string) => settings.find((s) => s.key === key)?.value;
    const last = await prisma.$queryRaw<
      { job: JobName; last: Date }[]
    >`SELECT job,MAX("finishedAt") AS last FROM "JobRun" WHERE ok=true GROUP BY job`;
    const issues = healthIssues({
      now: Date.now(),
      heartbeat: get("workerHeartbeat")
        ? Date.parse(get("workerHeartbeat")!)
        : null,
      startedAt: get("workerStartedAt")
        ? Date.parse(get("workerStartedAt")!)
        : null,
      lastSuccess: Object.fromEntries(
        last.map((r) => [r.job, r.last.valueOf()]),
      ),
      live: get("mode") === "live",
    });
    return Response.json(
      { ok: !issues.length, issues },
      {
        status: issues.length ? 503 : 200,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch {
    return Response.json(
      { ok: false, issues: ["Database unavailable"] },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
