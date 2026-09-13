import { requireAdmin } from "@/lib/admin-auth";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { notFound } from "next/navigation";
export default async function EditRace(props: PageProps<"/admin/race/[id]">) {
  await requireAdmin();
  const { id } = await props.params;
  const race = await prisma.race.findUnique({
    where: { id },
    include: {
      status: true,
      candidates: {
        include: { results: true },
        orderBy: [{ nominee: "desc" }, { name: "asc" }],
      },
    },
  });
  if (!race) notFound();
  const candidates = race.candidates.filter(
    (c) => c.nominee || c.results.length,
  );
  const action = "/api/admin/update";
  const field = "block w-full rounded border border-control bg-surface p-2";
  return (
    <div className="max-w-3xl pb-16">
      <Link href="/admin">← Admin dashboard</Link>
      <h1 className="mt-3 text-xl font-bold sm:text-2xl">{race.title}</h1>
      <p className="mt-2 text-sm">
        Updates appear in the public live feed on its next refresh. Manual entry
        pauses automatic updates for this race until you resume its feed.
      </p>
      {(await props.searchParams).saved && (
        <p
          role="status"
          className="mt-3 rounded bg-success text-success-ink p-3"
        >
          Changes saved.
        </p>
      )}
      <form action={action} method="post" className="mt-8 space-y-3">
        <h2 className="text-lg font-semibold">Manual vote totals</h2>
        <input type="hidden" name="operation" value="manual" />
        <input type="hidden" name="raceId" value={id} />
        {candidates.map((c) => (
          <label key={c.id} className="block">
            {c.name} ({c.party})
            <input type="hidden" name="candidateId" value={c.id} />
            <input
              name={`votes:${c.id}`}
              className={field}
              type="number"
              min="0"
              max="2147483647"
              required
              defaultValue={c.results.find((r) => r.raceId === id)?.votes ?? 0}
            />
          </label>
        ))}
        <label className="block">
          Official source URL
          <input
            className={field}
            type="url"
            name="sourceUrl"
            required
            defaultValue={race.status?.resultSourceUrl ?? ""}
          />
        </label>
        <label className="block">
          Reporting percentage (leave blank if not published)
          <input
            className={field}
            type="number"
            min="0"
            max="100"
            step="any"
            name="reportingPct"
            defaultValue={race.status?.reportingPct ?? ""}
          />
        </label>
        <button
          className="rounded bg-action px-4 py-2 text-on-action"
          disabled={!candidates.length}
        >
          Save totals
        </button>
      </form>
      <form action={action} method="post" className="mt-8 space-y-3">
        <h2 className="text-lg font-semibold">Publish a race call</h2>
        <input type="hidden" name="operation" value="call" />
        <input type="hidden" name="raceId" value={id} />
        <label className="block">
          Winner
          <select name="candidateId" required className={field}>
            {candidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Called by
          <input
            className={field}
            name="calledBy"
            required
            minLength={2}
            maxLength={120}
          />
        </label>
        <label className="block">
          Call source URL
          <input className={field} name="calledUrl" type="url" required />
        </label>
        <label className="block">
          Call time, ISO 8601 with time zone
          <input
            className={field}
            name="calledAt"
            required
            defaultValue={new Date().toISOString()}
          />
        </label>
        <button
          className="rounded bg-action px-4 py-2 text-on-action"
          disabled={!candidates.length}
        >
          Publish call
        </button>
      </form>
      <div className="mt-5 flex flex-wrap gap-3">
        {(["uncall", "clear-flag", "resume-feed"] as const).map((operation) => (
          <form key={operation} action={action} method="post">
            <input type="hidden" name="operation" value={operation} />
            <input type="hidden" name="raceId" value={id} />
            <button className="rounded border border-control px-3 py-2">
              {operation === "uncall"
                ? "Retract call"
                : operation === "clear-flag"
                  ? "Clear review flag"
                  : "Resume automatic feed"}
            </button>
          </form>
        ))}
      </div>
      <p className="mt-3 text-sm">
        Results source:{" "}
        {race.status?.manualOverride ? "manual" : "automatic when configured"}.{" "}
        {race.status?.flagged ?? ""}
      </p>
      <h2 className="mt-8 text-lg font-semibold">Ballot review</h2>
      <ul className="mt-3 divide-y divide-rule">
        {race.candidates.map((c) => (
          <li key={c.id} className="flex justify-between gap-3 py-3">
            <span>
              {c.name} ({c.party})
            </span>
            <form action={action} method="post">
              <input type="hidden" name="operation" value="nominee" />
              <input type="hidden" name="candidateId" value={c.id} />
              <input type="hidden" name="nominee" value={String(!c.nominee)} />
              <button className="underline">
                {c.nominee
                  ? "Remove from confirmed ballot"
                  : "Confirm on ballot"}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
