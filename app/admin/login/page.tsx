import type { Metadata } from "next";
import { LoginForm } from "./login-form";

// Rendered per request and never cached (next.config.ts also sends Cache-Control: no-store).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <div className="max-w-sm pb-16">
      <h1 className="text-xl font-bold sm:text-2xl">Admin sign in</h1>
      <LoginForm />
    </div>
  );
}
