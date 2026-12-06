import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { configFromToml, loadConfig } from "./config.ts";

const dirs: string[] = [];
function tmp(toml?: string): string {
  const d = mkdtempSync(join(tmpdir(), "ralph-config-"));
  dirs.push(d);
  if (toml !== undefined) writeFileSync(join(d, ".ralph.toml"), toml);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("configFromToml", () => {
  test("accepts kebab-case and snake_case keys", () => {
    expect(configFromToml({ iterations: 5, yolobox: true, "prd-dir": "a", workspace_mode: "worktree", "workspace-dir": "~/w" })).toEqual({
      ok: true,
      path: ".ralph.toml",
      defaults: { iterations: 5, yolobox: true, prdDir: "a", workspaceMode: "worktree", workspaceDir: "~/w" },
    });
  });

  test("rejects unknown keys and bad values", () => {
    expect(configFromToml({ iteration: 5 }).ok).toBe(false);
    expect(configFromToml({ iterations: 0 }).ok).toBe(false);
    expect(configFromToml({ iterations: 2.5 }).ok).toBe(false);
    expect(configFromToml({ yolobox: "yes" }).ok).toBe(false);
    expect(configFromToml({ "workspace-mode": "cow" }).ok).toBe(false);
    expect(configFromToml({ "prd-dir": "  " }).ok).toBe(false);
  });
});

describe("loadConfig", () => {
  test("a missing file gives empty defaults", () => {
    expect(loadConfig(tmp())).toEqual({ ok: true, defaults: {}, path: null });
  });

  test("reads .ralph.toml from the directory", () => {
    const d = tmp('iterations = 12\nworkspace-mode = "copy-on-write"\n');
    expect(loadConfig(d)).toEqual({
      ok: true,
      path: join(d, ".ralph.toml"),
      defaults: { iterations: 12, workspaceMode: "copy-on-write" },
    });
  });

  test("invalid TOML is an error", () => {
    const r = loadConfig(tmp("iterations = = 3"));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("invalid TOML");
  });
});

describe("ralph with .ralph.toml", () => {
  const entry = new URL("../index.tsx", import.meta.url).pathname;
  test("a bad config fails before the TUI starts", () => {
    const r = Bun.spawnSync(["bun", entry], { cwd: tmp("bogus = 1\n") });
    expect(r.exitCode).toBe(1);
    expect(r.stderr.toString()).toContain('unknown key "bogus"');
  });

  test("--help still works with a bad config", () => {
    const r = Bun.spawnSync(["bun", entry, "--help"], { cwd: tmp("bogus = 1\n") });
    expect(r.exitCode).toBe(0);
  });

  test("worktree mode from config is checked by preflight", () => {
    const r = Bun.spawnSync(["bun", entry], { cwd: tmp('workspace-mode = "worktree"\n') });
    expect(r.exitCode).toBe(1);
    expect(r.stderr.toString()).toContain("needs a git repository");
  });
});
