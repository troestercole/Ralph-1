import { describe, expect, test } from "bun:test";
import { accessSync, constants, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

describe("package.json bin", () => {
  test("exposes the ralph command pointing at the entry point", () => {
    expect(pkg.bin).toEqual({ ralph: "./src/index.tsx" });
  });

  test("entry point is executable and runs under bun", () => {
    const entry = join(root, pkg.bin.ralph);
    expect(() => accessSync(entry, constants.X_OK)).not.toThrow();
    expect(readFileSync(entry, "utf8").split("\n")[0]).toBe("#!/usr/bin/env bun");
  });

  test("published files include the entry point", () => {
    expect(pkg.files).toContain("src");
    expect(pkg.private).toBeUndefined();
  });
});
