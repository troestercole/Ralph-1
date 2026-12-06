import { describe, expect, test } from "bun:test";
import {
  DEFAULT_ITERATIONS,
  DEFAULT_PRD_DIR,
  DEFAULT_WORKSPACE_DIR,
  DEFAULT_WORKSPACE_MODE,
  USAGE,
  parseCliArgs,
} from "./args.ts";

describe("parseCliArgs", () => {
  test("defaults", () => {
    expect(parseCliArgs([])).toEqual({
      ok: true,
      options: {
        iterations: DEFAULT_ITERATIONS,
        yolobox: false,
        prdDir: DEFAULT_PRD_DIR,
        workspaceMode: DEFAULT_WORKSPACE_MODE,
        workspaceDir: DEFAULT_WORKSPACE_DIR,
        help: false,
      },
    });
  });

  test("all flags", () => {
    const r = parseCliArgs([
      "--yolobox",
      "--iterations",
      "20",
      "--prd-dir",
      "prd/active",
      "--workspace-mode",
      "worktree",
      "--workspace-dir",
      "/tmp/ws",
    ]);
    expect(r).toEqual({
      ok: true,
      options: {
        iterations: 20,
        yolobox: true,
        prdDir: "prd/active",
        workspaceMode: "worktree",
        workspaceDir: "/tmp/ws",
        help: false,
      },
    });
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

  test("rejects an unknown workspace mode", () => {
    const r = parseCliArgs(["--workspace-mode", "cow"]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("none, worktree, copy-on-write");
  });

  test("config defaults apply, and flags override them", () => {
    const defaults = { iterations: 9, yolobox: true, prdDir: "p", workspaceMode: "copy-on-write" as const, workspaceDir: "/w" };
    expect(parseCliArgs([], defaults)).toEqual({ ok: true, options: { ...defaults, help: false } });
    expect(
      parseCliArgs(["-n", "3", "--no-yolobox", "--prd-dir", "q", "--workspace-mode", "none", "--workspace-dir", "/v"], defaults),
    ).toEqual({
      ok: true,
      options: { iterations: 3, yolobox: false, prdDir: "q", workspaceMode: "none", workspaceDir: "/v", help: false },
    });
  });

  test("help flag", () => {
    expect(parseCliArgs(["-h"])).toMatchObject({ ok: true, options: { help: true } });
  });
});

describe("USAGE", () => {
  test("documents every flag with its default", () => {
    for (const flag of ["--iterations", "-n", "--yolobox", "--no-yolobox", "--prd-dir", "--workspace-mode", "--workspace-dir", "--help", "-h"]) {
      expect(USAGE).toContain(flag);
    }
    expect(USAGE).toContain(`default: ${DEFAULT_ITERATIONS}`);
    expect(USAGE).toContain(`default: ${DEFAULT_PRD_DIR}`);
    expect(USAGE).toContain(`default: ${DEFAULT_WORKSPACE_MODE}`);
    expect(USAGE).toContain(`default: ${DEFAULT_WORKSPACE_DIR}`);
    expect(USAGE).toContain(".ralph.toml");
  });

  test("lists the keyboard shortcuts and never contains the literal complete tag", () => {
    for (const key of ["c ", "x ", "q, ^C", "Esc"]) expect(USAGE).toContain(key);
    expect(USAGE).not.toContain("<promise>");
  });
});

describe("ralph --help", () => {
  test("prints usage and exits 0 without starting the TUI", () => {
    const entry = new URL("../index.tsx", import.meta.url).pathname;
    for (const flag of ["--help", "-h"]) {
      const r = Bun.spawnSync(["bun", entry, flag]);
      expect(r.exitCode).toBe(0);
      expect(r.stdout.toString().trim()).toBe(USAGE);
    }
  });
});
