import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/admin-auth";

// Every admin page lives under this route group. Admin pages are rendered per
// request and never cached (next.config.ts also sends Cache-Control: no-store).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

// Next renders a route's layouts and page side by side, so this check does not
// stop a page from rendering: every page under (protected) calls requireAdmin()
// first as well, and so does everything else rendered here (templates,
// server-rendered loading and not-found files, generateMetadata). Server
// actions and /api/admin route handlers call it themselves too.
// tests/admin-guard.test.ts checks every one.
export default async function ProtectedAdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return children;
}
