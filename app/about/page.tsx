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
    "What midterms.online covers, its known limits, where its data comes from, and how to send a correction.",
};

const CORRECTIONS_EMAIL = process.env.CORRECTIONS_EMAIL;

// plan.md "Known limits", in plain language.
const LIMITS: { title: string; body: ReactNode }[] = [
  {
    title: "Live results come from each state",
    body: (
      <>
        Results come from each state&rsquo;s official election site. The
        November feeds still need to be connected; an editor can enter results
        for every race. Automatic imports have been checked against historical
        elections in Georgia and Colorado. The site does not use a paid
        nationwide feed such as Decision Desk HQ. In Alaska, and in
        Maine&rsquo;s House and Senate races, election-night totals show
        first-choice votes. Ranked-choice counts follow later.
      </>
    ),
  },
  {
    title: "Race calls are made by people",
    body: (
      <>
        We never call a race automatically. An editor enters each call by hand,
        with the source and the time, for example &ldquo;Called by AP at 10:42
        PM ET&rdquo;.
      </>
    ),
  },
  {
    title: "How funding estimates work",
    body: (
      <>
        PACs pool their donors&rsquo; money, so filings cannot show which donor
        paid for a particular ad. We estimate each source&rsquo;s share of
        spending from its share of funding. If a group supplies 80% of a
        PAC&rsquo;s money, we attribute 80% of its spending to that group. We
        apply the same calculation at each step when money passes through
        several PACs. Figures include the calculation and links to the FEC
        filings.
      </>
    ),
  },
  {
    title: "Pass-through PACs",
    body: (
      <>
        We label a committee “pass-through” when its first filing is in 2025 or
        later and its two largest non-individual sources supply at least 75% of
        reported receipts. Every committee faces the same test. Incomplete
        reviews are marked “Funding not reviewed yet.” The “Donors not disclosed
        yet” label appears only after a completed review finds no regular donor
        report.
      </>
    ),
  },
  {
    title: "The disclosure gap",
    body: (
      <>
        A PAC formed late in the race can spend money, reported within 24 or 48
        hours, without revealing its donors until its next regular report, which
        may come after Election Day. Until that report arrives, the committee is
        marked &ldquo;Donors not disclosed yet&rdquo;.
      </>
    ),
  },
  {
    title: "Hidden donors",
    body: (
      <>
        Some nonprofit funding sources do not publicly disclose their donors,
        and an LLC name in a filing may not identify its beneficial owners. When
        money traces back to one of them, the chain stops there, and the page
        says so.
      </>
    ),
  },
  {
    title: "Funding links require filings",
    body: (
      <>
        We connect money only where FEC filings show it moving from one
        committee or organization to another. Shared vendors, treasurers, or
        addresses are never used to link groups, because many unrelated groups
        hire the same firms. Ad vendors appear only as facts on PAC pages.
      </>
    ),
  },
  {
    title: "Recent filings may be preliminary",
    body: (
      <>
        Processed FEC data lags behind the filings. Recent outside spending
        comes from 24- and 48-hour reports the FEC hasn&rsquo;t processed yet,
        and is marked &ldquo;Preliminary&rdquo; until it has.
      </>
    ),
  },
  {
    title: "Donor names",
    body: (
      <>
        Federal law bars using contributor information from FEC filings to ask
        for donations or for commercial purposes. This site names committees,
        organizations, and individuals who gave $100,000 or more to a spending
        committee, by name and amount only. There is no export and no contact
        information.
      </>
    ),
  },
  {
    title: "Governor campaign finance",
    body: (
      <>
        Not covered. Governors are state officials, so their campaigns report to
        their states, not to the FEC. This site currently imports federal
        campaign finance only.
      </>
    ),
  },
  {
    title: "District lines",
    body: (
      <>
        Courts blocked Missouri&rsquo;s 2025 congressional map for this
        election, so the map uses Missouri&rsquo;s 2022 lines. Louisiana&rsquo;s
        map faces legal challenges. If a court changes a state&rsquo;s
        districts, we redraw that state.
      </>
    ),
  },
];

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

      <h2 className="mt-12 text-lg font-semibold">Known limits</h2>
      {LIMITS.map((limit) => (
        <section key={limit.title} className="mt-6">
          <h3 className="font-semibold">{limit.title}</h3>
          <p className="mt-1">{limit.body}</p>
        </section>
      ))}

      <h2 className="mt-12 text-lg font-semibold">Sources and attribution</h2>
      <dl className="mt-2">
        {SOURCES.map((source, i) => (
          <div key={i} className="border-t border-rule py-3 first:border-t-0">
            <dt className="font-semibold">{source.name}</dt>
            <dd className="mt-0.5">{source.use}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-12 text-lg font-semibold">How the data is prepared</h2>
      <h3 className="mt-6 font-semibold">Contributions and spending</h3>
      <p className="mt-2">
        We keep direct contributions, earmarked bundles, coordinated activity
        and independent spending separate. ActBlue, WinRed and other reviewed
        payment services are not treated as original funding sources. Spending
        to support a candidate remains separate from spending to oppose an
        opponent.
      </p>
      <p className="mt-3">
        Funding reviews start with committees reporting at least $10,000 in
        candidate activity. They follow transfers of at least $25,000, up to
        three committee levels or a known group source. Small and anonymous
        individual donations stay grouped together. If receipts exceed the
        available reported total, estimates are held for review. Each source
        linked to a group needs supporting documentation; group membership does
        not change the calculations.
      </p>
      <p className="mt-3">
        The FEC allows this site 60 requests per hour, so reviews may take days.
        They resume where they left off. Until a review is complete, the
        spending committee stays listed as the direct source.
      </p>
      <h3 className="mt-6 font-semibold">Market odds</h3>
      <p className="mt-2">
        Kalshi prices use the midpoint between bids and offers when both are
        available. Polymarket prices use the Yes contract. The map averages
        linked party prices across providers and excludes quotes older than 15
        minutes. A missing quote stays blank; it is not treated as a zero chance
        of winning.
      </p>
      <h3 className="mt-6 font-semibold">Ballots and district lookup</h3>
      <p className="mt-2">
        Ballot lists are reviewed separately from FEC registrations. Names
        awaiting confirmation and missing ballots are marked pending. Missing
        vote totals stay blank until results arrive.
      </p>
      <p className="mt-3">
        Address lookup sends the address to the U.S. Census Bureau and does not
        save it. The map uses Census 2026 boundaries, with Missouri&rsquo;s 2022
        lines substituted. The displayed map uses simplified shapes; address
        lookup uses a more detailed copy.
      </p>
      <h2 className="mt-12 text-lg font-semibold">Corrections</h2>
      <p className="mt-2">
        {CORRECTIONS_EMAIL ? (
          <>
            Email{" "}
            <a href={`mailto:${CORRECTIONS_EMAIL}`}>{CORRECTIONS_EMAIL}</a> with
            the page and correction.
          </>
        ) : (
          <>A corrections email address is not available yet.</>
        )}{" "}
        Money figures are computed from FEC data and never edited by hand, so we
        fix a wrong figure by correcting the data or the rule that produced it.
      </p>
    </article>
  );
}
