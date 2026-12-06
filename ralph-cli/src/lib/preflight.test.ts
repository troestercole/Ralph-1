import { describe, expect, test } from "bun:test";
import { GIT_MISSING, NOT_A_REPO, preflight, YOLOBOX_MISSING } from "./preflight.ts";

describe("preflight", () => {
  test("skips the yolobox lookup when --yolobox is not set", () => {
    const looked: string[] = [];
    expect(preflight({ yolobox: false }, (b) => (looked.push(b), null))).toBeNull();
    expect(looked).toEqual([]);
  });

  test("passes when yolobox is on PATH", () => {
    expect(preflight({ yolobox: true }, (b) => (b === "yolobox" ? "/usr/local/bin/yolobox" : null))).toBeNull();
  });

  test("errors when yolobox is missing", () => {
    expect(preflight({ yolobox: true }, () => null)).toBe(YOLOBOX_MISSING);
  });

  test("default lookup uses PATH", () => {
    expect(preflight({ yolobox: true }, (b) => Bun.which(b === "yolobox" ? "definitely-not-a-binary-xyz" : b))).toBe(
      YOLOBOX_MISSING,
    );
  });

  describe("workspaces", () => {
    const all = (b: string) => `/bin/${b}`;
    test("worktree needs git and a repo", () => {
      expect(preflight({ yolobox: false, workspaceMode: "worktree" }, () => null, { repoRoot: "/r" })).toBe(GIT_MISSING);
      expect(preflight({ yolobox: false, workspaceMode: "worktree" }, all, { repoRoot: null })).toBe(NOT_A_REPO);
      expect(preflight({ yolobox: false, workspaceMode: "worktree" }, all, { repoRoot: "/r", workspaceRoot: "/w" })).toBeNull();
    });

    test("copy-on-write works outside git", () => {
      expect(preflight({ yolobox: false, workspaceMode: "copy-on-write" }, all, { repoRoot: null, cwd: "/p", workspaceRoot: "/w" })).toBeNull();
    });

    test("rejects a workspace dir inside the project", () => {
      for (const workspaceMode of ["worktree", "copy-on-write"] as const) {
        const err = preflight({ yolobox: false, workspaceMode }, all, { repoRoot: "/r", workspaceRoot: "/r/.ralph" });
        expect(err).toContain("inside the project");
      }
    });

    test("none mode skips workspace checks", () => {
      expect(preflight({ yolobox: false, workspaceMode: "none" }, () => null, { repoRoot: null })).toBeNull();
    });
  });
});
