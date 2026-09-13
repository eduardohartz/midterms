import { prisma } from "@/lib/db";
import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
};

export default async function AdminDashboardPage() {
  // Pages check the session themselves: Next renders a page alongside its layouts, so the
  // layout's check alone would not keep this page out of the RSC payload.
  await requireAdmin();

  const [races, mode, jobs, flagged] = await Promise.all([
    prisma.race.findMany({ orderBy: { id: "asc" } }),
    prisma.setting.findUnique({ where: { key: "mode" } }),
    prisma.jobRun.findMany({ orderBy: { startedAt: "desc" }, take: 30 }),
    prisma.raceStatus.findMany({ where: { flagged: { not: null } } }),
  ]);
  return (
    <div className="max-w-3xl pb-16">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-xl font-bold sm:text-2xl">Admin</h1>
        {/* A plain form POST: /admin/logout clears the cookie and redirects to /admin/login. */}
        <form method="post" action="/admin/logout">
          <button
            type="submit"
            className="h-11 cursor-pointer rounded-md border border-control bg-surface px-4 text-sm font-semibold text-ink hover:border-ink"
          >
            Sign out
          </button>
        </form>
      </div>
      <p className="mt-4">
        <Link href="/admin/money">
          Funding review, grouping and pending donors
        </Link>
      </p>
      <form
        action="/api/admin/update"
        method="post"
        className="mt-6 flex gap-3"
      >
        <input type="hidden" name="operation" value="mode" />
        <label>
          Site mode{" "}
          <select
            name="mode"
            className="rounded border border-control bg-surface p-2"
            defaultValue={mode?.value ?? "pre"}
          >
            <option value="pre">Pre-election</option>
            <option value="live">Live results</option>
          </select>
        </label>
        <button className="rounded border border-control px-4">
          Save mode
        </button>
      </form>
      <h2 className="mt-8 text-lg font-semibold">Results and ballot editor</h2>
      <p className="mt-2 text-sm">
        November official-feed mappings are pending. Every race has manual
        entry. Run results:coverage before election night.
      </p>
      <details className="mt-3">
        <summary>Select a race ({races.length})</summary>
        <ul className="mt-3 max-h-96 overflow-auto divide-y divide-rule">
          {races.map((r) => (
            <li className="py-2" key={r.id}>
              <Link href={`/admin/race/${r.id}`}>
                {r.id} · {r.title}
              </Link>
            </li>
          ))}
        </ul>
      </details>
      <h2 className="mt-8 text-lg font-semibold">Flagged results</h2>
      {!flagged.length ? (
        <p className="mt-2 text-sm">No result corrections awaiting review.</p>
      ) : (
        <ul>
          {flagged.map((r) => (
            <li key={r.raceId}>
              <Link href={`/admin/race/${r.raceId}`}>{r.raceId}</Link>:{" "}
              {r.flagged}
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-8 text-lg font-semibold">Worker health</h2>
      <p className="mt-2 text-sm">
        <Link href="/api/health" prefetch={false}>
          Health status
        </Link>
      </p>
      <form
        className="mt-3 flex gap-3"
        action="/api/admin/update"
        method="post"
      >
        <input type="hidden" name="operation" value="job" />
        <label>
          Refresh{" "}
          <select className="rounded border border-control p-2" name="job">
            {[
              "markets",
              "polls",
              "results",
              "efile",
              "upstream",
              "attribution",
              "bulk",
              "enrich",
              "reporting",
              "backup",
            ].map((j) => (
              <option key={j}>{j}</option>
            ))}
          </select>
        </label>
        <button className="rounded border border-control px-3">
          Request refresh
        </button>
      </form>
      <ul className="mt-3 space-y-2 text-sm">
        {jobs.map((j) => (
          <li key={j.id}>
            {j.job} · {j.startedAt.toISOString()} ·{" "}
            {j.finishedAt ? (j.ok ? "ok" : "failed") : "running"} · {j.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
