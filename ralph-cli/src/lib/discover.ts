import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Prd } from "../types";

/**
 * Find eligible PRDs: direct subdirectories of `prdDir` that contain a `project.md`.
 * `prdDir` is resolved against `cwd` (defaults to process.cwd()). Results are sorted by name.
 * Returns an empty list if the directory doesn't exist or can't be read.
 */
export function discoverPrds(prdDir: string, cwd: string = process.cwd()): Prd[] {
  const root = resolve(cwd, prdDir);
  let entries;
  try {
    entries = readdirSync(root, { withFileTypes: true });
  } catch {
    return [];
  }

  return entries
    .filter((d) => d.isDirectory() || (d.isSymbolicLink() && isDir(join(root, d.name))))
    .map((d) => {
      const dir = join(root, d.name);
      return {
        name: d.name,
        dir,
        projectFile: join(dir, "project.md"),
        progressFile: join(dir, "progress.md"),
      };
    })
    .filter((p) => existsSync(p.projectFile))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function isDir(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}
