import type { Metadata } from "next";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/format";
import { BALANCE, ELECTION_DAY, GOVERNOR_STATES, SENATE_REGULAR, SENATE_SPECIAL, STATE_NAMES } from "@/lib/races";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "About",
  description: "What midterms.online covers, its known limits, where its data comes from, and how to send a correction.",
};

const CORRECTIONS_EMAIL = process.env.CORRECTIONS_EMAIL;

// plan.md "Known limits", in plain language.
const LIMITS: { title: string; body: ReactNode }[] = [
  {
    title: "Live results come from each state",
    body: (
      <>
        No free service collects live results from every state, so we read each state&rsquo;s official results
        site. All November feed mappings are currently pending; every race has manual fallback. Automated adapters have been verified using historical Georgia and Colorado elections. A paid feed, such as Decision Desk
        HQ&rsquo;s, would cover every state; this site doesn&rsquo;t use one. In Alaska, and in Maine&rsquo;s
        House and Senate races, election-night totals are first-choice votes. The ranked-choice count comes
        later.
      </>
    ),
  },
  {
    title: "Race calls are made by people",
    body: (
      <>
        We never call a race automatically. An editor enters each call by hand, with the source and the time,
        for example &ldquo;Called by AP at 10:42 PM ET&rdquo;.
      </>
    ),
  },
  {
    title: "Following the money is an estimate",
    body: (
      <>
        Money is fungible. Once a PAC pools its donors&rsquo; money, no filing says which donor paid for which
        ad. So we estimate a group&rsquo;s share of a PAC&rsquo;s spending from its share of that PAC&rsquo;s
        funding: if a group gave 80% of a PAC&rsquo;s money, 80% of that PAC&rsquo;s spending is attributed to
        it. Money that moved through several PACs is traced the same way at each step. Every figure shows its
        math and links to the FEC filing it comes from.
      </>
    ),
  },
  {
    title: "Pass-through PACs",
    body: (
      <>
        A committee is labeled pass-through only if its first filing is in 2025 or later and its top two non-individual sources provide at least 75% of reported receipts. The same numerical rule applies to every committee. An incomplete crawl is labeled unreviewed; a donors-pending label requires a completed review confirming that no periodic donor report is available.
      </>
    ),
  },
  {
    title: "The disclosure gap",
    body: (
      <>
        A PAC formed late in the race can spend money, reported within 24 or 48 hours, without revealing its
        donors until its next regular report, which may come after Election Day. Until that report arrives,
        the committee is marked &ldquo;Donors not disclosed yet&rdquo;.
      </>
    ),
  },
  {
    title: "Hidden donors",
    body: (
      <>
        Some nonprofit funding sources do not publicly disclose their donors, and an LLC name in a filing may not identify its beneficial owners. When money traces back to one of them, the chain stops
        there, and the page says so.
      </>
    ),
  },
  {
    title: "No guessed links",
    body: (
      <>
        We connect money only where FEC filings show it moving from one committee or organization to another.
        Shared vendors, treasurers, or addresses are never used to link groups, because many unrelated groups
        hire the same firms. Ad vendors appear only as facts on PAC pages.
      </>
    ),
  },
  {
    title: "FEC data runs behind",
    body: (
      <>
        Processed FEC data lags behind the filings. Recent outside spending comes from 24- and 48-hour reports
        the FEC hasn&rsquo;t processed yet, and is marked &ldquo;Preliminary&rdquo; until it has.
      </>
    ),
  },
  {
    title: "Donor names",
    body: (
      <>
        Federal law bars using contributor information from FEC filings to ask for donations or for commercial
        purposes. This site names committees, organizations, and individuals who gave $100,000 or more to a
        spending committee, by name and amount only. There is no export and no contact information.
      </>
    ),
  },
  {
    title: "Governor campaign finance",
    body: (
      <>
        Not covered. Governors are state officials, so their campaigns report to their states, not to the FEC. This site currently imports federal campaign finance only.
      </>
    ),
  },
  {
    title: "District lines",
    body: (
      <>
        Courts blocked Missouri&rsquo;s 2025 congressional map for this election, so the map uses
        Missouri&rsquo;s 2022 lines. Louisiana&rsquo;s map faces legal challenges. If a court changes a
        state&rsquo;s districts, we redraw that state.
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
        <a href="https://kalshi.com/">Kalshi</a> and <a href="https://polymarket.com/">Polymarket</a>
      </>
    ),
    use: "Prediction market prices. These are market prices, not our forecast; we don’t publish one.",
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
        Candidate photos and websites (<a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>).
        Photos from Wikimedia Commons carry their own credit and license, shown with each photo.
      </>
    ),
  },
  {
    name: <a href="https://www.wikipedia.org/">Wikipedia</a>,
    use: (
      <>
        Short candidate bios, under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA</a>,
        with a link to the article wherever one is used.
      </>
    ),
  },
  {
    name: (
      <>
        <a href="https://github.com/unitedstates/congress-legislators">unitedstates/congress-legislators</a> and{" "}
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
  const specials = SENATE_SPECIAL.map((code) => STATE_NAMES[code]).join(" and ");

  return (
    <article className="max-w-prose">
      <h1 className="text-xl font-bold sm:text-2xl">About this site</h1>
      <p className="mt-4 text-lg">
        midterms.online covers the 2026 U.S. midterm elections on {formatDate(ELECTION_DAY, "long")}: all{" "}
        {BALANCE.house.seats} House seats, {senateRaces} Senate races (including special elections in{" "}
        {specials}), and {GOVERNOR_STATES.length} governor races.
      </p>
      <p className="mt-3">
        It brings together a national map, prediction-market odds, live results on election night, candidate
        profiles, and who is paying to support or oppose each candidate, traced back through pass-through PACs
        to the groups that fund them. The same rules apply to every group, on every side.
      </p>

      <h2 className="mt-12 text-lg font-semibold">Not covered</h2>
      <p className="mt-2">
        State legislatures and local races, ballot measures, county and precinct result maps, small individual
        donors, and campaign finance for governor races. We don&rsquo;t run a forecast model, and races are
        never called automatically.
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

      <h2 className="mt-12 text-lg font-semibold">How the numbers are assembled</h2><p className="mt-2">Committee contributions, earmarked bundles, coordinated activity, and independent spending are shown as different categories. ActBlue, WinRed and other reviewed payment conduits are excluded as funding sources. Supporting a candidate and opposing an opponent remain distinct activities.</p><p className="mt-3">The funding review starts with committees showing at least $10,000 in candidate activity, follows upstream committee receipts of at least $25,000, and stops recursion after three committee levels or at a known group root. Anonymous and small individual donors stay aggregated. If receipts exceed the available reported total, attribution is withheld for review. Registry membership is supported by a linked source; it never changes the numerical rules.</p><p className="mt-3">The current FEC key allows 60 requests per hour. Upstream reviews resume from checkpoints and may take days to complete; unreviewed committees retain direct attribution. Prices use Kalshi bid/ask midpoints when available and Polymarket Yes prices. Map odds average mapped party prices across providers, and discard quotes older than 15 minutes. Missing markets and missing votes are not zero probabilities or projected winners.</p><p className="mt-3">Candidate ballots are reviewed separately from FEC registrations. Unconfirmed names and missing ballots are marked pending. Address lookup sends the entered address to the Census geocoder and does not store it. The map uses Census 2026 boundaries, with Missouri substituted from its 2022 lines; display geometry is simplified, while lookup uses a separate detailed copy.</p>
      <h2 className="mt-12 text-lg font-semibold">Corrections</h2>
      <p className="mt-2">
        {CORRECTIONS_EMAIL?<>Email <a href={`mailto:${CORRECTIONS_EMAIL}`}>{CORRECTIONS_EMAIL}</a> with the page and correction.</>:<>A public corrections contact has not been configured yet.</>} Money figures are computed from FEC data and never edited by hand, so we fix a wrong figure by
        correcting the data or the rule that produced it.
      </p>
    </article>
  );
}
