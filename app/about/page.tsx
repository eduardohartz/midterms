import type { Metadata } from "next";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/format";
import {
  BALANCE,
  ELECTION_DAY,
  GOVERNOR_STATES,
  SENATE_REGULAR,
  SENATE_SPECIAL,
  STATE_NAMES,
} from "@/lib/races";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "About",
  description:
    "What midterms.online covers and where its data comes from.",
};

const SOURCES: { name: ReactNode; use: ReactNode }[] = [
  {
    name: <a href="https://www.fec.gov/data/">Federal Election Commission</a>,
    use: "Candidates and campaign finance filings. Public domain.",
  },
  {
    name: <a href="https://www.census.gov/">U.S. Census Bureau</a>,
    use: "Congressional district boundaries and address lookup. Public domain.",
  },
  {
    name: (
      <>
        <a href="https://kalshi.com/">Kalshi</a> and{" "}
        <a href="https://polymarket.com/">Polymarket</a>
      </>
    ),
    use: "Prediction market prices. The site does not publish its own forecast.",
  },
  {
    name: <a href="https://votehub.com/">VoteHub</a>,
    use: (
      <>
        Generic-ballot polls, licensed{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
      </>
    ),
  },
  {
    name: <a href="https://www.wikidata.org/">Wikidata</a>,
    use: (
      <>
        Candidate photos and websites (
        <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>).
        Photos from Wikimedia Commons carry their own credit and license, shown
        with each photo.
      </>
    ),
  },
  {
    name: <a href="https://www.wikipedia.org/">Wikipedia</a>,
    use: (
      <>
        Short candidate bios, under{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA</a>,
        with a link to the article wherever one is used.
      </>
    ),
  },
  {
    name: (
      <>
        <a href="https://github.com/unitedstates/congress-legislators">
          unitedstates/congress-legislators
        </a>{" "}
        and{" "}
        <a href="https://github.com/unitedstates/images">unitedstates/images</a>
      </>
    ),
    use: "Details and official photos of current members of Congress. CC0 / public domain.",
  },
  {
    name: "State election offices",
    use: "Live results, from each state’s official results site.",
  },
];

export default function AboutPage() {
  const senateRaces = SENATE_REGULAR.length + SENATE_SPECIAL.length;
  const specials = SENATE_SPECIAL.map((code) => STATE_NAMES[code]).join(
    " and ",
  );

  return (
    <article className="max-w-prose">
      <h1 className="text-xl font-bold sm:text-2xl">About this site</h1>
      <p className="mt-4 text-lg">
        midterms.online covers the 2026 U.S. midterm elections on{" "}
        {formatDate(ELECTION_DAY, "long")}: all {BALANCE.house.seats} House
        seats, {senateRaces} Senate races (including special elections in{" "}
        {specials}), and {GOVERNOR_STATES.length} governor races.
      </p>
      <p className="mt-3">
        Use the map to open a race, compare market odds or find a candidate.
        Funding pages trace disclosed money through PACs to the groups behind
        it. Results appear as they become available. The same funding rules
        apply to every group and party.
      </p>

      <h2 className="mt-12 text-lg font-semibold">Not covered</h2>
      <p className="mt-2">
        State legislatures and local races, ballot measures, county and precinct
        result maps, small individual donors, and campaign finance for governor
        races. We don&rsquo;t run a forecast model, and races are never called
        automatically.
      </p>

      <h2 className="mt-12 text-lg font-semibold">Sources and attribution</h2>
      <dl className="mt-2">
        {SOURCES.map((source, i) => (
          <div key={i} className="border-t border-rule py-3 first:border-t-0">
            <dt className="font-semibold">{source.name}</dt>
            <dd className="mt-0.5">{source.use}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
