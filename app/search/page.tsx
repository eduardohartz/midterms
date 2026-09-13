import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { Prisma } from "@/lib/generated/prisma/client";
import type { Party } from "@/lib/generated/prisma/enums";
import { STATE_CODES, STATE_NAMES } from "@/lib/races";
import { PARTIES, partyTextColor } from "@/lib/party";
export const metadata: Metadata = { title: "Search", robots: { index: false } };
export default async function SearchPage(props: PageProps<"/search">) {
  const params = await props.searchParams;
  const val = (k: string) =>
    (typeof params[k] === "string" ? params[k] : "").trim().slice(0, 100);
  const q = val("q"),
    state = val("state"),
    office = val("office"),
    party = val("party");
  const conditions = [
    Prisma.sql`(c.name ILIKE ${`%${q}%`} OR similarity(c.name, ${q}) > 0.2)`,
  ];
  if (state) conditions.push(Prisma.sql`r.state = ${state}`);
  if (office) conditions.push(Prisma.sql`r.office::text = ${office}`);
  if (party) conditions.push(Prisma.sql`c.party::text = ${party}`);
  const candidates =
    q || state || office || party
      ? await prisma.$queryRaw<
          {
            id: string;
            name: string;
            party: Party;
            raceId: string;
            title: string;
            photoUrl: string | null;
          }[]
        >(
          Prisma.sql`SELECT c.id, c.name, c.party, c."raceId", c."photoUrl", r.title FROM "Candidate" c JOIN "Race" r ON r.id = c."raceId" WHERE ${Prisma.join(conditions, " AND ")} ORDER BY c.nominee DESC, similarity(c.name, ${q}) DESC, c.name LIMIT 100`,
        )
      : [];
  const groups = q
    ? await prisma.group.findMany({
        where: { name: { contains: q, mode: "insensitive" } },
        take: 30,
        orderBy: { name: "asc" },
      })
    : [];
  const committees = q
    ? await prisma.committee.findMany({
        where: { name: { contains: q, mode: "insensitive" } },
        take: 30,
        orderBy: { name: "asc" },
      })
    : [];
  return (
    <>
      <h1 className="text-xl font-bold sm:text-2xl">
        Search candidates and funding sources
      </h1>
      <form className="mt-5 flex flex-wrap items-end gap-3" action="/search">
        <label className="grid w-full min-w-0 gap-1 text-sm sm:w-72">
          Name
          <input
            name="q"
            autoComplete="off"
            defaultValue={q}
            className="rounded border border-control bg-surface p-2"
          />
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          State
          <select
            name="state"
            defaultValue={state}
            className="rounded border border-control bg-surface p-2"
          >
            <option value="">All states</option>
            {STATE_CODES.map((s) => (
              <option key={s} value={s}>
                {STATE_NAMES[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          Office
          <select
            name="office"
            defaultValue={office}
            className="rounded border border-control bg-surface p-2"
          >
            <option value="">All offices</option>
            <option value="H">House</option>
            <option value="S">Senate</option>
            <option value="G">Governor</option>
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm">
          Party
          <select
            name="party"
            defaultValue={party}
            className="rounded border border-control bg-surface p-2"
          >
            <option value="">All parties</option>
            {Object.entries(PARTIES).map(([p, v]) => (
              <option key={p} value={p}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <button className="rounded bg-action px-5 py-2 text-on-action">
          Search
        </button>
      </form>
      <section className="mt-8">
        <h2 className="text-lg font-semibold">Candidates</h2>
        {candidates.length ? (
          <ul className="mt-3 divide-y divide-rule border-y border-rule">
            {candidates.map((c) => (
              <li key={c.id} className="flex items-center gap-4 py-3">
                {c.photoUrl && (
                  <img
                    src={c.photoUrl}
                    alt=""
                    width={40}
                    height={49}
                    loading="lazy"
                  />
                )}
                <div>
                  <Link href={`/candidate/${c.id}`} className="font-semibold">
                    {c.name}
                  </Link>
                  <span
                    className="ml-2"
                    style={{ color: partyTextColor(c.party) }}
                  >
                    {PARTIES[c.party].member}
                  </span>
                  <p className="text-sm">
                    <Link href={`/race/${c.raceId}`}>{c.title}</Link>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-muted">
            {q || state || office || party
              ? "No candidates match. Try another name or fewer filters."
              : "Search by name, or choose a state, office or party."}
          </p>
        )}
        {candidates.length === 100 && (
          <p className="mt-3">
            Showing the first 100 results. Narrow your search for more specific
            matches.
          </p>
        )}
      </section>
      {q && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Committees</h2>
          <ul className="mt-3 divide-y divide-rule">
            {committees.map((c) => (
              <li className="py-3" key={c.id}>
                <Link href={`/pac/${c.id}`}>{c.name}</Link>
              </li>
            ))}
          </ul>
          {!committees.length && (
            <p className="mt-2 text-muted">No matching committees.</p>
          )}
        </section>
      )}
      {q && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Groups</h2>
          <ul className="mt-3 divide-y divide-rule">
            {groups.map((g) => (
              <li className="py-3" key={g.slug}>
                <Link href={`/group/${g.slug}`}>{g.name}</Link>{" "}
                <span className="text-sm text-muted">{g.category}</span>
              </li>
            ))}
          </ul>
          {!groups.length && (
            <p className="mt-2 text-muted">No matching groups.</p>
          )}
        </section>
      )}
    </>
  );
}
