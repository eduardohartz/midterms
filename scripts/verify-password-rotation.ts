import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { signSession } from "../lib/admin-auth";
import { writeFile } from "node:fs/promises";
const base = "http://127.0.0.1:3001",
  original = process.env.ADMIN_PASSWORD!,
  old = signSession(Date.now() + 3600_000),
  temporary = randomBytes(32).toString("hex");
async function restart(password: string) {
  await new Promise<void>((resolve, reject) => {
    const p = spawn(
      "docker",
      [
        "compose",
        "--env-file",
        ".env",
        "-f",
        "docker/compose.staging.yml",
        "up",
        "-d",
        "--force-recreate",
        "web",
      ],
      { env: { ...process.env, ADMIN_PASSWORD: password }, stdio: "ignore" },
    );
    p.on("error", reject);
    p.on("close", (c) =>
      c === 0 ? resolve() : reject(Error("Staging restart failed")),
    );
  });
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(base + "/admin/login")).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw Error("Staging did not become ready");
}
async function status(token: string) {
  return (
    await fetch(base + "/api/admin/session", {
      headers: { cookie: `admin_session=${token}` },
    })
  ).status;
}
try {
  await restart(temporary);
  assert.equal(await status(old), 401);
  process.env.ADMIN_PASSWORD = temporary;
  assert.equal(await status(signSession(Date.now() + 3600_000)), 200);
  console.log(
    "Password rotation rejected old sessions and accepted a session signed with the temporary staging password.",
  );
} finally {
  process.env.ADMIN_PASSWORD = original;
  await restart(original);
  assert.equal(await status(signSession(Date.now() + 3600_000)), 200);
}
await writeFile(
  ".cache/password-rotation.json",
  JSON.stringify({
    passed: true,
    originalRestored: true,
    at: new Date().toISOString(),
  }),
);
console.log(
  "Staging restored to the original local password; the real local site was not changed.",
);
