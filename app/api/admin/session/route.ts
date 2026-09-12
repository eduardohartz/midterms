import { requireAdmin } from "@/lib/admin-auth";

// GET /api/admin/session: {"ok":true} with a valid admin session, 401 JSON without one.
export async function GET() {
  const denied = await requireAdmin("api");
  if (denied) return denied;
  return Response.json({ ok: true });
}
