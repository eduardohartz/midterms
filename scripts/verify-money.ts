import assert from "node:assert/strict";
import { prisma } from "../lib/db";
import { readFile } from "node:fs/promises";
const expected = JSON.parse(await readFile("fixtures/fec/direct-verification.json", "utf8")) as Record<string, Record<string, number>>;
try {
  for (const [id, values] of Object.entries(expected)) {
    const actual = new Map((await prisma.support.groupBy({ by: ["committeeId", "kind"], where: { candFecId: id, origin: "BULK", kind: { not: "EARMARKED" } }, _sum: { amount: true } })).map((r) => [`${r.committeeId}:${r.kind}`, Math.round(Number(r._sum.amount)*100)]));
    for (const [key, cents] of Object.entries(values)) assert.equal(actual.get(key), cents, `${id} ${key}`);
    assert.equal(actual.size, Object.keys(values).length);
    console.log(`${id}: ${actual.size} committee/activity totals agree with independent aggregation of FEC.gov pas226`);
  }
  const platforms = await prisma.support.count({ where: { kind: "EARMARKED", committeeId: { in: ["C00401224", "C00694323", "C00468314"] } } });
  assert.equal(platforms, 0);
  console.log("No processing-platform bundles;", await prisma.support.count({ where: {kind:"EARMARKED"} }), "earmarked transactions");
} finally { await prisma.$disconnect(); }
