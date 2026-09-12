import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";

export function Header() {
  return (
    <header className="border-b border-rule">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 py-3 sm:px-6">
        <Link href="/" className="text-lg font-bold no-underline">
          midterms<span className="font-normal text-muted">.online</span>
        </Link>
        <SearchForm id="site-search-q" label="Site search" className="w-full sm:w-80" />
      </div>
    </header>
  );
}
