import type { Metadata } from "next";
import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";

// Stub until Phase 2 adds candidate search (plan.md Phase 2, step 5).
export const metadata: Metadata = {
  title: "Search",
  robots: { index: false },
};

export default async function SearchPage(props: PageProps<"/search">) {
  const { q } = await props.searchParams;
  const query = (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 200) ?? "";

  return (
    <>
      <h1 className="text-xl font-bold sm:text-2xl">Search</h1>
      <SearchForm id="search-page-q" label="Search candidates" defaultValue={query} className="mt-4 max-w-xl" />
      <div className="mt-6 max-w-xl space-y-2">
        {query && (
          <p>
            You searched for <strong className="font-semibold">&ldquo;{query}&rdquo;</strong>.
          </p>
        )}
        <p>Candidate search arrives soon. Until then, you can find every race on its state&rsquo;s page.</p>
        <p>
          <Link href="/">Browse races by state</Link>
        </p>
      </div>
    </>
  );
}
