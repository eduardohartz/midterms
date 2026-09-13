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
          <h1 className="mt-2 text-xl font-bold sm:text-2xl">
            The 2026 midterms
          </h1>
          <p className="mt-3 max-w-xl text-muted">
            Explore House, Senate and governor races, with market odds, results
            and campaign funding.
          </p>
        </div>
        <Link href="/money" className="text-sm font-semibold">
          Follow the money →
        </Link>
      </div>
      <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(250px,1fr)]">
        <div className="min-w-0">
          <LiveMap races={races} moneyRows={moneyRows} groups={groups} />
        </div>
        <aside className="min-w-0 space-y-8">
          <Balance />
          <section className="border-t border-rule pt-4">
            <h2 className="text-lg font-semibold">Races to explore</h2>
            <ul className="mt-2 divide-y divide-rule">
              {["S-GA", "S-NC", "S-ME", "G-AZ", "H-PA-07", "H-TX-28"].map(
                (id) => {
                  const race = races.find((r) => r.id === id);
                  return (
                    race && (
                      <li key={id} className="">
                        <Link className="block py-3" href={`/race/${id}`}>
                          {race.title}
                        </Link>
                      </li>
                    )
                  );
                },
              )}
            </ul>
            <p className="mt-2 text-sm text-muted">
              A selection of House, Senate and governor races.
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
      <section id="states" className="mt-12 scroll-mt-6">
        <h2 className="text-lg font-semibold">Browse by state</h2>
        <ul className="mt-4 grid grid-cols-2 gap-x-6 sm:grid-cols-3 lg:grid-cols-4">
          {STATE_CODES.map((st) => (
            <li key={st} className="break-inside-avoid border-t border-rule">
              <Link className="block py-3" href={`/state/${st.toLowerCase()}`}>
                {STATE_NAMES[st]}
              </Link>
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
