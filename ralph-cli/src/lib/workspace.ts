import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import type { Prd } from "../types";
import type { WorkspaceMode } from "./args.ts";

/** Result of running an external command. */
export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Runs a command asynchronously. Injected in tests. */
export type Exec = (cmd: string[], cwd?: string) => Promise<ExecResult>;

export const defaultExec: Exec = async (cmd, cwd) => {
  try {
    const proc = Bun.spawn(cmd, { cwd, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ]);
    return { code, stdout, stderr };
  } catch (err) {
    return { code: 127, stdout: "", stderr: err instanceof Error ? err.message : String(err) };
  }
};

/** The directory an agent works in, plus the PRD paths as seen from inside it. */
export interface PreparedWorkspace {
  mode: Exclude<WorkspaceMode, "none">;
  /** Workspace root (the clone / worktree). */
  path: string;
  /** Branch checked out in the workspace, or null when the project isn't a git repo. */
  branch: string | null;
  /** Where the agent process runs: the workspace equivalent of the directory ralph was started in. */
  cwd: string;
  /** The PRD, with paths pointing into the workspace. */
  prd: Prd;
  /** True when an existing workspace from an earlier run was reused. */
  reused: boolean;
  /** Human-readable notes for the agent log (fallbacks, copied files…). */
  notes: string[];
}

export interface WorkspaceConfig {
  mode: Exclude<WorkspaceMode, "none">;
  /** Absolute workspace root (`--workspace-dir`, `~` already expanded). */
  root: string;
  /** Top of the git repo, or the start directory when copy-on-write runs outside git. */
  repoRoot: string;
  /** False when copy-on-write runs on a directory that isn't a git repo (no branch is created). */
  git: boolean;
  /** Directory ralph was started in. */
  cwd: string;
  platform?: NodeJS.Platform;
  exec?: Exec;
}

/** Expand a leading `~` and resolve against `cwd`. */
export function expandPath(p: string, cwd: string = process.cwd(), home: string = homedir()): string {
  if (p === "~") return home;
  if (p.startsWith("~/")) return join(home, p.slice(2));
  return resolve(cwd, p);
}

/** `<repo-name>-<hash>`: readable, and two checkouts with the same name don't collide. */
export function repoSlug(repoRoot: string): string {
  const hash = createHash("sha1").update(repoRoot).digest("hex").slice(0, 8);
  return `${basename(repoRoot) || "root"}-${hash}`;
}

/** Make a PRD directory name safe for a path segment and a git branch name. */
export function safeName(name: string): string {
  const s = name
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/^[-.]+|[-.]+$/g, "")
    .replace(/\.lock$/i, "");
  return s || "prd";
}

export function branchName(prd: Pick<Prd, "name">): string {
  return `ralph/${safeName(prd.name)}`;
}

export function workspacePath(root: string, repoRoot: string, prd: Pick<Prd, "name">): string {
  return join(root, repoSlug(repoRoot), safeName(prd.name));
}

/** True when `child` is `parent` or inside it. */
export function isInside(child: string, parent: string): boolean {
  const rel = relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/** Translate a path under `repoRoot` to the same place under `wsPath`. Paths outside the repo are kept. */
export function mapPath(p: string, repoRoot: string, wsPath: string): string {
  // git reports the real path (e.g. /private/tmp on macOS), so compare resolved paths.
  const rp = real(p);
  const root = real(repoRoot);
  return isInside(rp, root) ? join(wsPath, relative(root, rp)) : p;
}

function real(p: string): string {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}

export function mapPrd(prd: Prd, repoRoot: string, wsPath: string): Prd {
  const dir = mapPath(prd.dir, repoRoot, wsPath);
  return { ...prd, dir, projectFile: join(dir, "project.md"), progressFile: join(dir, "progress.md") };
}

/**
 * Copy-on-write clone command. APFS (macOS) uses clonefile via `cp -c`; Linux uses reflinks
 * where the filesystem supports them and falls back to a normal copy (`--reflink=auto`).
 */
export function cowCopyCommand(platform: NodeJS.Platform, src: string, dest: string): string[] {
  if (platform === "darwin") return ["cp", "-cR", src, dest];
  if (platform === "linux") return ["cp", "-R", "--reflink=auto", src, dest];
  return ["cp", "-R", src, dest];
}

function isDir(p: string): boolean {
  try {
    return statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function fail(what: string, r: ExecResult): never {
  throw new Error(`${what} failed: ${(r.stderr || r.stdout).trim() || `exit code ${r.code}`}`);
}

async function branchExists(exec: Exec, repo: string, branch: string): Promise<boolean> {
  return (await exec(["git", "-C", repo, "rev-parse", "--verify", "--quiet", `refs/heads/${branch}`])).code === 0;
}

/**
 * Create (or reuse) the workspace for `prd`. Workspaces live at `<root>/<repo-slug>/<prd>` and
 * persist after the agent ends, so spawning the same PRD again resumes where it left off.
 * Throws with a readable message on failure.
 */
export async function prepareWorkspace(prd: Prd, cfg: WorkspaceConfig): Promise<PreparedWorkspace> {
  const exec = cfg.exec ?? defaultExec;
  const path = workspacePath(cfg.root, cfg.repoRoot, prd);
  const branch = cfg.git ? branchName(prd) : null;
  const notes: string[] = [];
  let reused = false;

  if (existsSync(path)) {
    if (!isDir(path)) throw new Error(`Workspace path ${path} exists and is not a directory`);
    if (cfg.mode === "worktree" && !existsSync(join(path, ".git"))) {
      throw new Error(`Workspace path ${path} exists but is not a git worktree; remove it or pick another --workspace-dir`);
    }
    reused = true;
  } else {
    mkdirSync(dirname(path), { recursive: true });
    if (cfg.mode === "worktree") {
      const args = (await branchExists(exec, cfg.repoRoot, branch!))
        ? ["git", "-C", cfg.repoRoot, "worktree", "add", path, branch!]
        : ["git", "-C", cfg.repoRoot, "worktree", "add", "-b", branch!, path, "HEAD"];
      const r = await exec(args);
      if (r.code !== 0) fail("git worktree add", r);
    } else {
      const platform = cfg.platform ?? process.platform;
      let r = await exec(cowCopyCommand(platform, cfg.repoRoot, path));
      if (r.code !== 0 && platform === "darwin") {
        // `cp -c` fails on non-APFS volumes; fall back to a regular copy.
        notes.push(`Copy-on-write clone failed (${(r.stderr || "").trim() || `exit ${r.code}`}); fell back to a full copy.`);
        r = await exec(["cp", "-R", cfg.repoRoot, path]);
      }
      if (r.code !== 0) fail("Copying the project", r);
      if (branch) {
        const switchArgs = (await branchExists(exec, path, branch))
          ? ["git", "-C", path, "switch", branch]
          : ["git", "-C", path, "switch", "-c", branch];
        const s = await exec(switchArgs);
        if (s.code !== 0) fail(`git switch to ${branch}`, s);
      }
    }
  }

  const mapped = mapPrd(prd, cfg.repoRoot, path);
  // A worktree only has committed files; bring an uncommitted PRD along so the agent can see it.
  if (mapped.dir !== prd.dir && !existsSync(mapped.projectFile) && existsSync(prd.projectFile)) {
    cpSync(prd.dir, mapped.dir, { recursive: true });
    notes.push(`Copied the PRD folder into the workspace (it isn't committed in ${branch ?? "the project"}).`);
  }

  return { mode: cfg.mode, path, branch, cwd: mapPath(cfg.cwd, cfg.repoRoot, path), prd: mapped, reused, notes };
}

/** Synchronous `git rev-parse --show-toplevel`, for startup. Null when `cwd` isn't in a git repo. */
export function findRepoRoot(cwd: string = process.cwd()): string | null {
  try {
    const r = Bun.spawnSync(["git", "-C", cwd, "rev-parse", "--show-toplevel"], { stdout: "pipe", stderr: "ignore" });
    if (r.exitCode !== 0) return null;
    const out = r.stdout.toString().trim();
    return out || null;
  } catch {
    return null;
  }
}
