import Link from "next/link";
import { SearchForm } from "@/components/SearchForm";
import { ThemeSelect } from "@/components/ThemeSelect";

export function Header() {
  return (
    <header className="border-b border-rule">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:gap-x-6 sm:px-6">
        <Link
          href="/"
          className="mr-auto inline-flex min-h-11 items-center text-lg font-bold tracking-tight no-underline"
        >
          midterms<span className="font-normal text-muted">.online</span>
        </Link>
        <div className="order-3 flex w-full flex-wrap items-center gap-x-6 gap-y-3 lg:order-none lg:w-auto">
          <nav
            aria-label="Main navigation"
            className="flex gap-5 text-sm font-semibold"
          >
            <Link className="inline-flex min-h-11 items-center" href="/">
              Races
            </Link>
            <Link className="inline-flex min-h-11 items-center" href="/money">
              Money
            </Link>
            <Link className="inline-flex min-h-11 items-center" href="/about">
              About
            </Link>
          </nav>
          <SearchForm
            id="site-search-q"
            label="Search candidates, committees and groups"
            className="w-full sm:ml-auto sm:w-80"
          />
        </div>
        <ThemeSelect />
      </div>
    </header>
  );
}
