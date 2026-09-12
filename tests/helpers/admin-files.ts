import { existsSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** Everything in these directories is admin-only, so each entry point must call requireAdmin() first. */
export const ADMIN_DIRS = ["app/admin/(protected)", "app/api/admin"] as const;

/**
 * Every file under app/admin/(protected)/ and app/api/admin/, recursively, as
 * sorted repo-relative paths with forward slashes. Tests pass another `root`
 * to run the same listing over a scratch tree.
 */
export function listAdminFiles(root: string = REPO_ROOT): string[] {
  return ADMIN_DIRS.flatMap((dir) => listFilesUnder(root, dir)).sort();
}

/** Every file under `root/dir`, recursively, as repo-relative paths with forward slashes. */
export function listFilesUnder(root: string, dir: string): string[] {
  const absolute = join(root, dir);
  if (!existsSync(absolute)) return [];
  return readdirSync(absolute, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort();
}
