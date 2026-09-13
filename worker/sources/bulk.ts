import { createWriteStream } from "node:fs";
import { mkdir, rename, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parse } from "csv-parse";
import yauzl from "yauzl";
import { sourceFetch } from "./http";

export const BULK_BASE = "https://www.fec.gov/files/bulk-downloads/2026";
export async function bulkFile(name: string, force = false): Promise<string> {
  if (!/^[a-z0-9]+$/.test(name)) throw new Error("Invalid bulk name");
  const path = `.cache/fec/${name}.zip`;
  await mkdir(".cache/fec", { recursive: true });
  const cached = await stat(path).catch(() => null);
  if (!force && cached && cached.size > 0 && Date.now() - cached.mtimeMs < 7 * 86_400_000) return path;
  const response = await sourceFetch(`${BULK_BASE}/${name}.zip`);
  if (!response.body) throw new Error(`Empty archive: ${name}`);
  await pipeline(Readable.fromWeb(response.body as import("node:stream/web").ReadableStream<Uint8Array>), createWriteStream(`${path}.part`));
  await rename(`${path}.part`, path);
  return path;
}
/** One data member, lazy streamed; never inflate a multi-GB archive into memory. */
export async function* zipRows(path: string): AsyncGenerator<string[]> {
  const zip = await new Promise<yauzl.ZipFile>((resolve, reject) => yauzl.open(path, { lazyEntries: true, autoClose: false }, (e, z) => e ? reject(e) : resolve(z!)));
  try {
    const entry = await new Promise<yauzl.Entry>((resolve, reject) => {
      zip.on("error", reject);
      zip.on("end", () => reject(new Error("No text member in archive")));
      zip.on("entry", (e: yauzl.Entry) => /\.(txt|csv)$/i.test(e.fileName) ? resolve(e) : zip.readEntry());
      zip.readEntry();
    });
    const stream = await new Promise<Readable>((resolve, reject) => zip.openReadStream(entry, (e, s) => e ? reject(e) : resolve(s!)));
    const parser = stream.pipe(parse({ delimiter: "|", quote: false, relax_column_count: false, skip_empty_lines: true, trim: true }));
    for await (const row of parser) yield row as string[];
  } finally { zip.close(); }
}
export function fecDate(value: string): Date | null {
  if (!value.trim()) return null;
  const match = /^(\d{2})\/?(\d{2})\/?(\d{4})$/.exec(value);
  const date = new Date(match ? `${match[3]}-${match[1]}-${match[2]}T00:00:00Z` : value);
  return Number.isFinite(date.valueOf()) ? date : null;
}
export function dollars(value: string | number): string {
  const text = String(value || "0").trim().replace(/^(-?)\./, "$10.");
  if (!/^-?\d+(\.\d{1,2})?$/.test(text)) throw new Error("Invalid FEC amount");
  return text;
}
