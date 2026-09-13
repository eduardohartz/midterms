import { readFile, writeFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
export async function readCsv(path: string): Promise<Record<string, string>[]> { return parse(await readFile(path, "utf8"), { columns: true, skip_empty_lines: true, bom: true, trim: true }); }
export async function writeCsv(path: string, fields: string[], rows: object[]) {
  const cell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  await writeFile(path, [fields.join(","), ...rows.map((r) => fields.map((f) => cell((r as Record<string, unknown>)[f])).join(","))].join("\n") + "\n");
}
