import { Pool } from "pg";
import { prisma } from "../lib/db";
import { type JobName } from "../lib/job-specs";
import { FecBudgetError } from "./sources/fec";
const locks = new Pool({ connectionString: process.env.DATABASE_URL, max: 12 });
export async function runJob(name: JobName, job: () => Promise<unknown>) {
  const lock = await locks.connect();
  const key = [
    "bulk",
    "efile",
    "upstream",
    "attribution",
    "reporting",
  ].includes(name)
    ? "midterms:money"
    : `midterms:${name}`;
  let run: number | undefined;
  try {
    const { rows } = await lock.query(
      "SELECT pg_try_advisory_lock(hashtext($1)) AS locked",
      [key],
    );
    if (!rows[0].locked) return false;
    run = (
      await prisma.jobRun.create({ data: { job: name, startedAt: new Date() } })
    ).id;
    try {
      const message = String((await job()) ?? "Completed");
      await prisma.jobRun.update({
        where: { id: run },
        data: {
          ok: true,
          finishedAt: new Date(),
          message: message.slice(0, 1000),
        },
      });
      console.log(`${name}: ${message}`);
      return true;
    } catch (error) {
      const deferred = error instanceof FecBudgetError;
      const message = error instanceof Error ? error.message : "Job failed";
      await prisma.jobRun.update({
        where: { id: run },
        data: {
          ok: deferred,
          finishedAt: new Date(),
          message: message.slice(0, 1000),
        },
      });
      console.error(`${name}: ${message}`);
      return deferred;
    }
  } finally {
    await lock.query("SELECT pg_advisory_unlock(hashtext($1))", [key]);
    lock.release();
  }
}
export async function closeJobLocks() {
  await locks.end();
}
