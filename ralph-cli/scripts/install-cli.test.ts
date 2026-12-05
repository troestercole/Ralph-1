import { afterEach, describe, expect, test } from "bun:test";
import { lstatSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { installBinary, installDir } from "./install-cli";

const dirs: string[] = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), "ralph-install-"));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("installDir", () => {
  test("prefers RALPH_INSTALL_DIR, then BUN_INSTALL/bin, then ~/.bun/bin", () => {
    expect(installDir({ RALPH_INSTALL_DIR: "/opt/x", BUN_INSTALL: "/b" })).toBe("/opt/x");
    expect(installDir({ BUN_INSTALL: "/b" })).toBe("/b/bin");
    expect(installDir({})).toBe(join(homedir(), ".bun", "bin"));
  });
});

describe("installBinary", () => {
  test("copies the binary into a new dir and makes it executable", () => {
    const src = join(tmp(), "ralph");
    writeFileSync(src, "binary");
    const dir = join(tmp(), "nested", "bin");
    const target = installBinary(src, dir);
    expect(target).toBe(join(dir, "ralph"));
    expect(readFileSync(target, "utf8")).toBe("binary");
    expect(statSync(target).mode & 0o111).toBe(0o111);
  });

  test("replaces an existing symlink (e.g. from bun link) instead of writing through it", () => {
    const work = tmp();
    const src = join(work, "ralph");
    writeFileSync(src, "new");
    const linked = join(work, "index.tsx");
    writeFileSync(linked, "source");
    const dir = tmp();
    symlinkSync(linked, join(dir, "ralph"));
    const target = installBinary(src, dir);
    expect(lstatSync(target).isSymbolicLink()).toBe(false);
    expect(readFileSync(target, "utf8")).toBe("new");
    expect(readFileSync(linked, "utf8")).toBe("source");
  });

  test("errors when the build output is missing", () => {
    expect(() => installBinary(join(tmp(), "missing"), tmp())).toThrow(/bun run build/);
  });
});
