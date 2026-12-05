import { describe, expect, test } from "bun:test";
import { Glob } from "bun";
import { join } from "node:path";
import { STATUS_COLOR } from "./status.ts";
import { BORDER_STYLE, COLORS } from "./theme.ts";

const SRC = join(import.meta.dir, "..");

async function sourceFiles(): Promise<string[]> {
  const files: string[] = [];
  for await (const f of new Glob("**/*.{ts,tsx}").scan(SRC)) {
    if (f.includes(".test.") || f.endsWith("lib/theme.ts")) continue;
    files.push(f);
  }
  return files;
}

describe("theme", () => {
  test("palette values are valid hex colors", () => {
    for (const value of Object.values(COLORS)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
    expect(BORDER_STYLE).toBe("rounded");
  });

  test("status colors come from the palette", () => {
    const palette = new Set<string>(Object.values(COLORS));
    for (const c of Object.values(STATUS_COLOR)) expect(palette.has(c)).toBe(true);
  });

  test("no component hardcodes hex colors or border styles", async () => {
    const offenders: string[] = [];
    for (const f of await sourceFiles()) {
      const text = await Bun.file(join(SRC, f)).text();
      if (/["']#[0-9a-fA-F]{3,8}["']/.test(text)) offenders.push(`${f}: hex color`);
      if (/borderStyle="/.test(text)) offenders.push(`${f}: literal borderStyle`);
    }
    expect(offenders).toEqual([]);
  });
});
