import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Prd } from "../types";
import {
  branchName,
  cowCopyCommand,
  expandPath,
  findRepoRoot,
  isInside,
  mapPrd,
  prepareWorkspace,
  repoSlug,
  safeName,
  workspacePath,
} from "./workspace.ts";

const dirs: string[] = [];
function tmp(prefix: string): string {
  const d = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  dirs.push(d);
  return d;
}
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): string {
  const r = Bun.spawnSync(["git", "-C", cwd, ...args], {
    env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" },
  });
  if (r.exitCode !== 0) throw new Error(r.stderr.toString());
  return r.stdout.toString().trim();
}

function prdIn(root: string, name: string): Prd {
  const dir = join(root, "prd", "backlog", name);
  return { name, dir, projectFile: join(dir, "project.md"), progressFile: join(dir, "progress.md") };
}

/** A repo with one committed PRD ("committed") and one untracked PRD ("fresh"), plus an untracked file. */
function makeRepo(): string {
  const repo = tmp("ralph-repo-");
  git(repo, "init", "-q", "-b", "main");
  for (const name of ["committed", "fresh"]) {
    mkdirSync(prdIn(repo, name).dir, { recursive: true });
    writeFileSync(prdIn(repo, name).projectFile, `# ${name}\n- [ ] task\n`);
  }
  git(repo, "add", "prd/backlog/committed");
  git(repo, "commit", "-q", "-m", "init");
  writeFileSync(join(repo, ".env.local"), "SECRET=1\n");
  return repo;
}

describe("helpers", () => {
  test("expandPath", () => {
    expect(expandPath("~", "/c", "/home/u")).toBe("/home/u");
    expect(expandPath("~/.ralph", "/c", "/home/u")).toBe("/home/u/.ralph");
    expect(expandPath("ws", "/c", "/home/u")).toBe("/c/ws");
    expect(expandPath("/abs", "/c", "/home/u")).toBe("/abs");
  });

  test("safeName / branchName", () => {
    expect(safeName("my prd: v2")).toBe("my-prd-v2");
    expect(safeName("..")).toBe("prd");
    expect(safeName("x.lock")).toBe("x");
    expect(branchName({ name: "ralph-cli-tui" })).toBe("ralph/ralph-cli-tui");
  });

  test("repoSlug is stable and differs per path", () => {
    expect(repoSlug("/a/proj")).toBe(repoSlug("/a/proj"));
    expect(repoSlug("/a/proj")).not.toBe(repoSlug("/b/proj"));
    expect(repoSlug("/a/proj")).toStartWith("proj-");
    expect(workspacePath("/w", "/a/proj", { name: "x" })).toBe(`/w/${repoSlug("/a/proj")}/x`);
  });

  test("isInside / mapPrd", () => {
    expect(isInside("/r/a", "/r")).toBe(true);
    expect(isInside("/r", "/r")).toBe(true);
    expect(isInside("/rx", "/r")).toBe(false);
    const p = mapPrd({ name: "n", dir: "/nope/r/prd/n", projectFile: "", progressFile: "" }, "/nope/r", "/w");
    expect(p.dir).toBe("/w/prd/n");
    expect(p.projectFile).toBe("/w/prd/n/project.md");
  });

  test("cowCopyCommand per platform", () => {
    expect(cowCopyCommand("darwin", "/s", "/d")).toEqual(["cp", "-cR", "/s", "/d"]);
    expect(cowCopyCommand("linux", "/s", "/d")).toEqual(["cp", "-R", "--reflink=auto", "/s", "/d"]);
    expect(cowCopyCommand("win32", "/s", "/d")).toEqual(["cp", "-R", "/s", "/d"]);
  });
});

describe("prepareWorkspace (real git)", () => {
  test("findRepoRoot", () => {
    const repo = makeRepo();
    expect(findRepoRoot(join(repo, "prd"))).toBe(repo);
    expect(findRepoRoot(tmp("ralph-norepo-"))).toBeNull();
  });

  test("worktree: creates a branch, maps paths, and reuses on second spawn", async () => {
    const repo = makeRepo();
    const root = tmp("ralph-ws-");
    const prd = prdIn(repo, "committed");
    const cfg = { mode: "worktree" as const, root, repoRoot: repo, git: true, cwd: repo };

    const ws = await prepareWorkspace(prd, cfg);
    expect(ws.path).toBe(workspacePath(root, repo, prd));
    expect(ws.branch).toBe("ralph/committed");
    expect(ws.reused).toBe(false);
    expect(ws.cwd).toBe(ws.path);
    expect(ws.prd.projectFile).toBe(join(ws.path, "prd/backlog/committed/project.md"));
    expect(existsSync(ws.prd.projectFile)).toBe(true);
    expect(git(ws.path, "branch", "--show-current")).toBe("ralph/committed");
    // Worktrees only have committed files.
    expect(existsSync(join(ws.path, ".env.local"))).toBe(false);
    expect(git(repo, "worktree", "list")).toContain(ws.path);

    const again = await prepareWorkspace(prd, cfg);
    expect(again.reused).toBe(true);
    expect(again.path).toBe(ws.path);
  });

  test("worktree: copies an uncommitted PRD into the workspace", async () => {
    const repo = makeRepo();
    const ws = await prepareWorkspace(prdIn(repo, "fresh"), {
      mode: "worktree",
      root: tmp("ralph-ws-"),
      repoRoot: repo,
      git: true,
      cwd: repo,
    });
    expect(readFileSync(ws.prd.projectFile, "utf-8")).toContain("# fresh");
    expect(ws.notes.join(" ")).toContain("Copied the PRD folder");
  });

  test("worktree: reuses an existing ralph/<prd> branch", async () => {
    const repo = makeRepo();
    git(repo, "branch", "ralph/committed");
    const ws = await prepareWorkspace(prdIn(repo, "committed"), {
      mode: "worktree",
      root: tmp("ralph-ws-"),
      repoRoot: repo,
      git: true,
      cwd: repo,
    });
    expect(git(ws.path, "branch", "--show-current")).toBe("ralph/committed");
  });

  test("copy-on-write: clones everything (including untracked files) onto a new branch", async () => {
    const repo = makeRepo();
    const sub = join(repo, "prd");
    const ws = await prepareWorkspace(prdIn(repo, "fresh"), {
      mode: "copy-on-write",
      root: tmp("ralph-ws-"),
      repoRoot: repo,
      git: true,
      cwd: sub,
    });
    expect(existsSync(join(ws.path, ".env.local"))).toBe(true);
    expect(existsSync(ws.prd.projectFile)).toBe(true);
    expect(ws.notes.some((n) => n.includes("Copied the PRD"))).toBe(false);
    expect(ws.cwd).toBe(join(ws.path, "prd"));
    expect(git(ws.path, "branch", "--show-current")).toBe("ralph/fresh");
    // The source repo is untouched.
    expect(git(repo, "branch", "--show-current")).toBe("main");
  });

  test("copy-on-write outside git: copies without a branch", async () => {
    const dir = tmp("ralph-plain-");
    const prd = prdIn(dir, "p");
    mkdirSync(prd.dir, { recursive: true });
    writeFileSync(prd.projectFile, "- [ ] x\n");
    const ws = await prepareWorkspace(prd, { mode: "copy-on-write", root: tmp("ralph-ws-"), repoRoot: dir, git: false, cwd: dir });
    expect(ws.branch).toBeNull();
    expect(existsSync(ws.prd.projectFile)).toBe(true);
  });

  test("darwin: falls back to a plain copy when clonefile fails", async () => {
    const calls: string[][] = [];
    const ws = await prepareWorkspace(
      { name: "p", dir: "/nope/r/p", projectFile: "/nope/r/p/project.md", progressFile: "" },
      {
        mode: "copy-on-write",
        root: tmp("ralph-ws-"),
        repoRoot: "/nope/r",
        git: false,
        cwd: "/nope/r",
        platform: "darwin",
        exec: async (cmd) => {
          calls.push(cmd);
          return cmd[1] === "-cR" ? { code: 1, stdout: "", stderr: "clonefile: not supported" } : { code: 0, stdout: "", stderr: "" };
        },
      },
    );
    expect(calls.map((c) => c[1])).toEqual(["-cR", "-R"]);
    expect(ws.notes[0]).toContain("fell back to a full copy");
  });

  test("errors are readable", async () => {
    const root = tmp("ralph-ws-");
    const repo = makeRepo();
    const prd = prdIn(repo, "committed");
    const path = workspacePath(root, repo, prd);
    mkdirSync(path, { recursive: true });
    await expect(prepareWorkspace(prd, { mode: "worktree", root, repoRoot: repo, git: true, cwd: repo })).rejects.toThrow(
      "is not a git worktree",
    );
    await expect(
      prepareWorkspace(prdIn(repo, "fresh"), {
        mode: "worktree",
        root,
        repoRoot: repo,
        git: true,
        cwd: repo,
        exec: async () => ({ code: 128, stdout: "", stderr: "fatal: boom" }),
      }),
    ).rejects.toThrow("git worktree add failed: fatal: boom");
  });
});
