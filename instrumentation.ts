// Next runs register() once when the server starts, before it serves any
// request. It does not run during `next build`.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getAdminPassword } = await import("@/lib/admin-auth");
    try {
      // Throws if ADMIN_PASSWORD is missing or shorter than 24 characters.
      getAdminPassword();
    } catch (error) {
      // Left alone, Next logs a failed register() and keeps the server up,
      // answering every request with a 500. Exit instead: the app refuses to boot.
      console.error(`Refusing to start: ${error instanceof Error ? error.message : String(error)}`);
      process.exit(1);
    }
  }
}
