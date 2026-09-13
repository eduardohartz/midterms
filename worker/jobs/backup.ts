import { mkdir, readdir, rename, stat, unlink } from "node:fs/promises";
import { spawn } from "node:child_process";
import { join } from "node:path";
export async function backupDatabase() {
  const directory = process.env.BACKUP_DIR || "/backups";
  await mkdir(directory, { recursive: true });
  const url = new URL(process.env.DATABASE_URL!);
  const name = `midterms-${new Date().toISOString().replaceAll(":", "-")}.dump`;
  const target = join(directory, name);
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      process.env.PG_DUMP_BIN || "pg_dump",
      [
        "-Fc",
        "-h",
        url.hostname,
        "-p",
        url.port || "5432",
        "-U",
        decodeURIComponent(url.username),
        "-d",
        url.pathname.slice(1),
        "-f",
        target + ".part",
      ],
      {
        env: { ...process.env, PGPASSWORD: decodeURIComponent(url.password) },
        stdio: ["ignore", "ignore", "pipe"],
      },
    );
    let message = "";
    child.stderr.on("data", (d) => (message += String(d)));
    child.on("error", () => reject(Error("pg_dump could not start")));
    child.on("close", (code) =>
      code === 0
        ? resolve()
        : reject(
            Error(
              `Database backup failed (exit ${code}): ${message.slice(0, 200)}`,
            ),
          ),
    );
  });
  if ((await stat(target + ".part")).size < 100)
    throw Error("Backup output was unexpectedly small");
  await rename(target + ".part", target);
  const retention = Math.max(
    7,
    Number(process.env.BACKUP_RETENTION_DAYS || 14),
  );
  for (const file of await readdir(directory))
    if (
      /^midterms-.*\.dump$/.test(file) &&
      Date.now() - (await stat(join(directory, file))).mtimeMs >
        retention * 86400_000
    )
      await unlink(join(directory, file));
  return `Saved ${name}`;
}
