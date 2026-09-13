export const JOB_INTERVALS = {
  markets: 60_000,
  polls: 86_400_000,
  results: 60_000,
  efile: 3_600_000,
  upstream: 3_600_000,
  attribution: 86_400_000,
  bulk: 7 * 86_400_000,
  enrich: 7 * 86_400_000,
  reporting: 7 * 86_400_000,
  backup: 86_400_000,
} as const;
export type JobName = keyof typeof JOB_INTERVALS;
export function jobInterval(job: JobName, live: boolean) {
  return job === "markets" && live ? 15_000 : JOB_INTERVALS[job];
}
export function healthIssues({
  now,
  heartbeat,
  startedAt,
  lastSuccess,
  live,
}: {
  now: number;
  heartbeat: number | null;
  startedAt: number | null;
  lastSuccess: Partial<Record<JobName, number>>;
  live: boolean;
}) {
  const issues: string[] = [];
  if (!heartbeat || now - heartbeat > 180_000)
    issues.push("Worker heartbeat is missing or older than three minutes");
  for (const job of Object.keys(JOB_INTERVALS) as JobName[]) {
    if (job === "results" && !live) continue;
    const baseline = lastSuccess[job] ?? startedAt;
    if (!baseline || now - baseline > 3 * jobInterval(job, live))
      issues.push(`${job}: last success overdue`);
  }
  return issues;
}
