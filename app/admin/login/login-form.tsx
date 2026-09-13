"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

// The form's action is a server action, so React renders it as a plain
// multipart POST form. Before (or without) client JavaScript, the browser posts
// it, Next runs signIn, and the page comes back with the message.
export function LoginForm() {
  const [message, formAction, pending] = useActionState<
    string | null,
    FormData
  >(signIn, null);

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-2">
      <label htmlFor="password" className="text-sm font-semibold">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
        autoFocus
        aria-invalid={!!message}
        aria-describedby={message ? "login-message" : undefined}
        className="h-11 w-full rounded-md border border-control bg-surface px-3 text-base text-ink"
      />
      {message && (
        <p id="login-message" role="alert" className="text-sm font-semibold">
          {message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="mt-2 h-11 cursor-pointer self-start rounded-md bg-action px-4 text-sm font-semibold text-on-action hover:bg-action-hover disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
