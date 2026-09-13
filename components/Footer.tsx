import Link from "next/link";

// Attribution per plan.md "Known limits → Attribution". /about has the longer version.
export function Footer() {
  return (
    <footer className="mt-20 border-t border-rule">
      <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-8 px-4 py-10 text-sm text-muted sm:px-6 md:grid-cols-[3fr_2fr]">
        <section aria-labelledby="footer-sources">
          <h2 id="footer-sources" className="font-semibold text-ink">
            Data sources
          </h2>
          <ul className="mt-3 space-y-2">
            <li>
              <a href="https://www.fec.gov/data/">
                Federal Election Commission
              </a>{" "}
              and <a href="https://www.census.gov/">U.S. Census Bureau</a>:
              candidates, campaign finance, and district lines (public domain)
            </li>
            <li>
              <a href="https://kalshi.com/">Kalshi</a> and{" "}
              <a href="https://polymarket.com/">Polymarket</a>: prediction
              market prices
            </li>
            <li>
              <a href="https://votehub.com/">VoteHub</a>: generic-ballot polls (
              <a href="https://creativecommons.org/licenses/by/4.0/">
                CC BY 4.0
              </a>
              )
            </li>
            <li>
              <a href="https://www.wikidata.org/">Wikidata</a> (CC0) and{" "}
              <a href="https://www.wikipedia.org/">Wikipedia</a> (text under{" "}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/">
                CC BY-SA
              </a>
              , linked where used): photos, websites, and short bios
            </li>
            <li>
              <a href="https://github.com/unitedstates/congress-legislators">
                unitedstates/congress-legislators
              </a>{" "}
              and{" "}
              <a href="https://github.com/unitedstates/images">
                unitedstates/images
              </a>
              : details and photos of current members of Congress (CC0 / public
              domain)
            </li>
            <li>
              Each state&rsquo;s official election results site: live results
            </li>
          </ul>
        </section>
        <div className="space-y-3">
          <p>
            <Link href="/about" className="font-semibold text-ink">
              About this site
            </Link>
            : coverage, sources and corrections.
          </p>
          <p>
            Funding figures come from FEC filings. An editor enters each race
            call with its source and time.
          </p>
        </div>
      </div>
    </footer>
  );
}
