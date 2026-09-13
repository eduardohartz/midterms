"use client";
import { useState } from "react";
import Link from "next/link";
type Match = {
  house: string;
  senate: string[];
  governor: string | null;
  matchedAddress: string;
};
export function DistrictLookup() {
  const [match, setMatch] = useState<Match | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className="border-t border-rule pt-4">
      <h2 className="text-lg font-semibold">Find your races</h2>
      <p className="mt-2 text-sm text-muted">
        Enter an address to find its House, Senate and governor races. The U.S.
        Census Bureau receives the address; this site does not save it.
      </p>
      <form
        className="mt-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          setMatch(null);
          try {
            const r = await fetch("/api/lookup", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                address: new FormData(e.currentTarget).get("address"),
              }),
            });
            const j = await r.json();
            if (!r.ok) throw Error(j.error);
            setMatch(j);
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : "Address lookup failed. Try again or browse races by state.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label htmlFor="district-address" className="text-sm">
          Street, city, state and ZIP code
        </label>
        <input
          id="district-address"
          name="address"
          required
          minLength={8}
          maxLength={250}
          autoComplete="street-address"
          aria-invalid={!!error}
          aria-describedby={error ? "district-error" : undefined}
          className="mt-1 w-full rounded border border-control bg-surface px-3 py-2"
        />
        <button
          disabled={busy}
          className="mt-3 rounded bg-action px-4 py-2 text-sm text-on-action disabled:opacity-60"
        >
          {busy ? "Looking up…" : "Find my races"}
        </button>
      </form>
      <div aria-live="polite">
        {error && (
          <p id="district-error" className="mt-3 text-sm text-rep-text">
            {error} <Link href="/#states">Browse by state</Link>.
          </p>
        )}
        {match && (
          <div className="mt-3">
            <p className="text-sm">{match.matchedAddress}</p>
            <ul className="mt-2 space-y-1">
              {[
                match.house,
                ...match.senate,
                ...(match.governor ? [match.governor] : []),
              ].map((id) => (
                <li key={id}>
                  <Link href={`/race/${id}`}>{id}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
