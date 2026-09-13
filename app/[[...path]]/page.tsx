import { notFound } from "next/navigation";
import { Balance } from "@/components/LiveResults";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { mapMoney } from "@/lib/map-data";
import { LiveMap } from "@/components/LiveMap";
import { OddsBar } from "@/components/OddsBar";
import { GenericPolls } from "@/components/GenericPolls";
import { DistrictLookup } from "@/components/DistrictLookup";
import { daysUntil, formatDate } from "@/lib/format";
import { ELECTION_DAY, STATE_CODES, STATE_NAMES } from "@/lib/races";
export const revalidate = 60;
export function generateStaticParams() {
  return [];
}
export default async function Home(props: PageProps<"/[[...path]]">) {
  const params = await props.params;
  if (params.path?.length) {
    notFound();
  }
  const [races, moneyRows, groups] = await Promise.all([
    prisma.race.findMany({
      where: { stage: "general" },
      orderBy: [{ state: "asc" }, { district: "asc" }],
    }),
    mapMoney(),
    prisma.group.findMany({
      select: { slug: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const days = daysUntil(ELECTION_DAY);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
        <div>
          <p className="text-sm text-muted">
            November 3, 2026
            {days > 0
              ? ` · ${days} days to Election Day`
              : days === 0
                ? " · Election Day"
                : " · Counting and certification"}
          </p>
          <h1 className="mt-2 text-2xl font-bold sm:text-[40px] sm:leading-tight">
            The midterms, in view.
          </h1>
          <p className="mt-3 max-w-2xl text-muted">
            Every race. The odds. And the money behind the candidates.
          </p>
        </div>
        <Link href="/money" className="text-sm font-semibold">
          Follow the money →
        </Link>
      </div>
      <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(250px,1fr)]">
        <div className="order-2 lg:order-1">
          <LiveMap races={races} moneyRows={moneyRows} groups={groups} />
        </div>
        <aside className="contents lg:order-2 lg:block lg:space-y-8">
          <Balance />
          <section className="order-3 border-t border-ink pt-4">
            <h2 className="text-lg font-semibold">Races to explore</h2>
            <ul className="mt-2 divide-y divide-rule">
              {["S-GA", "S-NC", "S-ME", "G-AZ", "H-PA-07", "H-TX-28"].map(
                (id) => {
                  const race = races.find((r) => r.id === id);
                  return (
                    race && (
                      <li key={id} className="py-2.5">
                        <Link href={`/race/${id}`}>{race.title}</Link>
                      </li>
                    )
                  );
                },
              )}
            </ul>
            <p className="mt-2 text-xs text-muted">
              A selection across offices; these are not race ratings.
            </p>
          </section>
          <DistrictLookup />
        </aside>
      </div>
      <div className="grid gap-8 md:grid-cols-2">
        <OddsBar scope="House" />
        <OddsBar scope="Senate" />
      </div>
      <GenericPolls />
      <section className="mt-12">
        <h2 className="text-lg font-semibold">Browse by state</h2>
        <ul className="mt-4 gap-x-8 sm:columns-3 lg:columns-4">
          {STATE_CODES.map((st) => (
            <li
              key={st}
              className="break-inside-avoid border-t border-rule py-2.5"
            >
              <Link href={`/state/${st.toLowerCase()}`}>{STATE_NAMES[st]}</Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="mt-6 text-sm text-muted">
        Election Day: {formatDate(ELECTION_DAY, "long")}. Louisiana House races
        use one all-party ballot, with a December 12 runoff if needed. Missouri
        uses its 2022 district lines.
      </p>
    </>
  );
}
