import { readdir, unlink, readFile } from "node:fs/promises";
import { join } from "node:path";
// next build loads these in its own child process. Load the same production
// precedence here so a local build actually checks its configured credentials.
for (const name of [
  ".env.production.local",
  ".env.local",
  ".env.production",
  ".env",
]) {
  try {
    process.loadEnvFile(name);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
// Next copies local env files into standalone independently of tracing exclusions.
// Remove only generated copies. The real local/private environment is untouched.
for (const name of await readdir(".next/standalone"))
  if (name === ".env" || name.startsWith(".env."))
    await unlink(join(".next/standalone", name));
const secrets = ["ADMIN_PASSWORD", "FEC_API_KEY", "CLOUDFLARE_TUNNEL_TOKEN"]
  .map((k) => process.env[k])
  .filter((s) => s && s.length >= 16);
async function scan(dir) {
  for (const file of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, file.name);
    if (file.isDirectory()) await scan(path);
    else if (/\.(js|json|html|rsc)$/.test(file.name)) {
      const text = await readFile(path, "utf8");
      if (secrets.some((s) => text.includes(s)))
        throw Error("A configured credential appeared in generated output");
    }
  }
}
if (secrets.length) {
  await scan(".next/server");
  await scan(".next/static");
}
console.log(
  secrets.length
    ? "Standalone environment files removed; configured credentials absent from generated output."
    : "Standalone environment files removed; no credentials configured for this build.",
);
