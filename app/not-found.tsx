import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <div className="max-w-xl">
      <h1 className="text-xl font-bold sm:text-2xl">Page not found</h1>
      <p className="mt-3">There&rsquo;s no page at this address. It may be mistyped, or the race may not exist.</p>
      <p className="mt-3">
        <Link href="/">Browse races by state</Link>, or search for a candidate above.
      </p>
    </div>
  );
}
