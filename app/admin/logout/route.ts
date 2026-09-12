import { endAdminSession } from "@/lib/admin-auth";

// POST /admin/logout: clears the session cookie and sends the browser to the
// login page. It needs no guard; signing out without a session changes nothing.
export async function POST() {
  await endAdminSession();
  // A relative Location works behind any proxy; request.url may carry the internal host.
  return new Response(null, { status: 303, headers: { Location: "/admin/login" } });
}
