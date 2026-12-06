import type { CliOptions } from "./args.ts";
import { isInside } from "./workspace.ts";

/** Resolves a binary name to its path on PATH, or null when it isn't installed. */
export type Which = (bin: string) => string | null;

export const defaultWhich: Which = (bin) => Bun.which(bin);

export const YOLOBOX_MISSING =
  "--yolobox was passed but the `yolobox` binary was not found on PATH.\n" +
  "Install yolobox, or run without --yolobox to execute claude directly.";

export const GIT_MISSING = "--workspace-mode worktree needs `git`, but it was not found on PATH.";

export const NOT_A_REPO =
  "--workspace-mode worktree needs a git repository, but the current directory isn't inside one.\n" +
  "Run ralph from your project, or use --workspace-mode copy-on-write.";

/** Paths resolved at startup that the workspace checks need. */
export interface PreflightContext {
  /** `git rev-parse --show-toplevel`, or null outside a repo. */
  repoRoot: string | null;
  /** Absolute workspace root (--workspace-dir, `~` expanded). */
  workspaceRoot?: string;
  /** Directory ralph was started in. */
  cwd?: string;
}

/**
 * Checks that the external binaries and paths the chosen mode needs are in place.
 * Returns an error message, or null when everything is in place.
 * Runs before the renderer starts so the message prints to a normal terminal.
 */
export function preflight(
  options: Pick<CliOptions, "yolobox"> & Partial<Pick<CliOptions, "workspaceMode">>,
  which: Which = defaultWhich,
  ctx: PreflightContext = { repoRoot: null },
): string | null {
  if (options.yolobox && !which("yolobox")) return YOLOBOX_MISSING;

  const mode = options.workspaceMode ?? "none";
  if (mode === "none") return null;

  if (mode === "worktree") {
    if (!which("git")) return GIT_MISSING;
    if (!ctx.repoRoot) return NOT_A_REPO;
  }
  if (mode === "copy-on-write" && !which("cp")) return "--workspace-mode copy-on-write needs `cp` on PATH.";

  const source = ctx.repoRoot ?? ctx.cwd;
  if (ctx.workspaceRoot && source && isInside(ctx.workspaceRoot, source)) {
    return (
      `--workspace-dir (${ctx.workspaceRoot}) is inside the project (${source}).\n` +
      "Workspaces must live outside it, or each one would contain the others. The default is ~/.ralph."
    );
  }
  return null;
}
