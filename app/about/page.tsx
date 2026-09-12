import type { Metadata } from "next";
import type { ReactNode } from "react";
import { formatDate } from "@/lib/format";
import { BALANCE, ELECTION_DAY, GOVERNOR_STATES, SENATE_REGULAR, SENATE_SPECIAL, STATE_NAMES } from "@/lib/races";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "About",
  description: "What midterms.online covers, its known limits, where its data comes from, and how to send a correction.",
};

const CORRECTIONS_EMAIL = "corrections@midterms.online";

// plan.md "Known limits", in plain language.
const LIMITS: { title: string; body: ReactNode }[] = [
  {
    title: "Live results come from each state",
    body: (
      <>
        No free service collects live results from every state, so we read each state&rsquo;s official results
        site. Several states will need an editor to enter results by hand. A paid feed, such as Decision Desk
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
        Some committees are set up shortly before an election, get almost all of their money from one or two
        other organizations, and spend it on ads. We call these pass-through PACs and show where their money
        came from. News reports often call them &ldquo;shell&rdquo; or &ldquo;pop-up&rdquo; PACs.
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
        Nonprofits organized under section 501(c)(4) of the tax code don&rsquo;t have to disclose their donors,
        and LLCs don&rsquo;t disclose their owners. When money traces back to one of them, the chain stops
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
        Not covered. Governors are state officials, so their campaigns report to their states, not to the FEC,
        and there is no free source of 2026 state campaign finance data. OpenSecrets discontinued its API in
        April 2025, and FollowTheMoney&rsquo;s state data only runs through 2024.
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

      <h2 className="mt-12 text-lg font-semibold">Corrections</h2>
      <p className="mt-2">
        Email <a href={`mailto:${CORRECTIONS_EMAIL}`}>{CORRECTIONS_EMAIL}</a> with the page and what&rsquo;s
        wrong. Money figures are computed from FEC data and never edited by hand, so we fix a wrong figure by
        correcting the data or the rule that produced it.
      </p>
    </article>
  );
}
