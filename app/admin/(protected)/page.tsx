import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
};

export default async function AdminDashboardPage() {
  // Pages check the session themselves: Next renders a page alongside its layouts, so the
  // layout's check alone would not keep this page out of the RSC payload.
  await requireAdmin();

  return (
    <div className="max-w-3xl pb-16">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-xl font-bold sm:text-2xl">Admin</h1>
        {/* A plain form POST: /admin/logout clears the cookie and redirects to /admin/login. */}
        <form method="post" action="/admin/logout">
          <button
            type="submit"
            className="h-10 cursor-pointer rounded-md border border-muted bg-white px-4 text-sm font-semibold text-ink hover:border-ink"
          >
            Sign out
          </button>
        </form>
      </div>
      <p className="mt-4"><Link href="/admin/money">Funding review, grouping and pending donors</Link></p>
    </div>
  );
}
