import { describe, expect, test } from "bun:test";
import { DEFAULT_ITERATIONS, DEFAULT_PRD_DIR, parseCliArgs } from "./args.ts";

describe("parseCliArgs", () => {
  test("defaults", () => {
    expect(parseCliArgs([])).toEqual({
      ok: true,
      options: { iterations: DEFAULT_ITERATIONS, yolobox: false, prdDir: DEFAULT_PRD_DIR, help: false },
    });
  });

  test("all flags", () => {
    const r = parseCliArgs(["--yolobox", "--iterations", "20", "--prd-dir", "prd/active"]);
    expect(r).toEqual({ ok: true, options: { iterations: 20, yolobox: true, prdDir: "prd/active", help: false } });
  });

  test("--iterations=5 form and -n short", () => {
    expect(parseCliArgs(["--iterations=5"])).toMatchObject({ ok: true, options: { iterations: 5 } });
    expect(parseCliArgs(["-n", "7"])).toMatchObject({ ok: true, options: { iterations: 7 } });
  });

  test("rejects invalid iterations", () => {
    for (const v of ["0", "-1", "abc", "2.5", ""]) {
      expect(parseCliArgs(["--iterations", v]).ok).toBe(false);
    }
  });

  test("rejects unknown flags and positionals", () => {
    expect(parseCliArgs(["--bogus"]).ok).toBe(false);
    expect(parseCliArgs(["extra"]).ok).toBe(false);
  });

  test("help flag", () => {
    expect(parseCliArgs(["-h"])).toMatchObject({ ok: true, options: { help: true } });
  });
});
