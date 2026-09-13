"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { attemptLogin, clientIp, startAdminSession } from "@/lib/admin-auth";

// The login form's server action. It is the one server action that doesn't
// call requireAdmin(), because it is how an admin gets a session. It lives
// outside app/admin/(protected)/, and tests/admin-guard.test.ts allows it by name.

/**
 * Returns the message to show under the form. On success it sets the session
 * cookie and redirects to /admin instead of returning.
 */
export async function signIn(
  _previousMessage: string | null,
  formData: FormData,
): Promise<string> {
  const password = formData.get("password");
  const result = attemptLogin(
    clientIp(await headers()),
    typeof password === "string" ? password : "",
  );
  if (result === "too-many-attempts")
    return "Too many attempts. Try again in 15 minutes.";
  if (result === "wrong-password")
    return "That password did not match. Try again.";
  await startAdminSession();
  redirect("/admin");
}
