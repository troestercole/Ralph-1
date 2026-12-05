#!/usr/bin/env bun
// Installs the compiled `dist/ralph` binary (from `bun run build`) into a bin dir.
//
// Target dir: $RALPH_INSTALL_DIR, else $BUN_INSTALL/bin, else ~/.bun/bin.
// An existing `ralph` there (e.g. a `bun link` symlink) is removed first, never
// written through, so a symlink back into this checkout can't clobber src/.

import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, unlinkSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join, resolve } from "node:path";

export function installDir(env: Record<string, string | undefined> = process.env): string {
  if (env.RALPH_INSTALL_DIR) return resolve(env.RALPH_INSTALL_DIR);
  const bunHome = env.BUN_INSTALL || join(homedir(), ".bun");
  return join(bunHome, "bin");
}

export function installBinary(source: string, dir: string, name = "ralph"): string {
  if (!existsSync(source)) {
    throw new Error(`${source} not found. Run \`bun run build\` first.`);
  }
  mkdirSync(dir, { recursive: true });
  const target = join(dir, name);
  try {
    lstatSync(target);
    unlinkSync(target);
  } catch {
    // nothing installed yet
  }
  copyFileSync(source, target);
  chmodSync(target, 0o755);
  return target;
}

if (import.meta.main) {
  const source = join(import.meta.dir, "..", "dist", "ralph");
  const dir = installDir();
  try {
    const target = installBinary(source, dir);
    console.log(`Installed ralph to ${target}`);
    const onPath = (process.env.PATH ?? "").split(delimiter).some((p) => resolve(p) === dir);
    if (!onPath) console.log(`Note: ${dir} is not on your PATH. Add it to run \`ralph\` anywhere.`);
  } catch (err) {
    console.error(`install-cli: ${(err as Error).message}`);
    process.exitCode = 1;
  }
}
