import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold sm:text-2xl">Page not found</h1>
      <p className="mt-3">
        This address does not match a page. Check the link or browse the race
        map.
      </p>
      <p className="mt-3">
        <Link href="/">Browse races by state</Link>, or search for a candidate
        above.
      </p>
    </div>
  );
}
