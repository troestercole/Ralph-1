import { parseArgs } from "node:util";

export const WORKSPACE_MODES = ["none", "worktree", "copy-on-write"] as const;
/** Where each agent runs: the project itself, a git worktree, or a copy-on-write clone. */
export type WorkspaceMode = (typeof WORKSPACE_MODES)[number];

export interface CliOptions {
  /** Max iterations per agent. */
  iterations: number;
  /** Run agents inside yolobox instead of calling claude directly. */
  yolobox: boolean;
  /** Directory scanned for PRDs (subdirectories containing project.md). */
  prdDir: string;
  /** How each agent's working copy is created. */
  workspaceMode: WorkspaceMode;
  /** Root directory for worktree / copy-on-write workspaces. `~` is expanded by the caller. */
  workspaceDir: string;
  /** Whether --help was requested. */
  help: boolean;
}

/** Values a `.ralph.toml` may set. Every key is optional; CLI flags override them. */
export type ConfigDefaults = Partial<Omit<CliOptions, "help">>;

export const DEFAULT_ITERATIONS = 30;
export const DEFAULT_PRD_DIR = "prd/backlog";
export const DEFAULT_WORKSPACE_MODE: WorkspaceMode = "none";
export const DEFAULT_WORKSPACE_DIR = "~/.ralph";

export type ParseResult = { ok: true; options: CliOptions } | { ok: false; error: string };

export function isWorkspaceMode(v: unknown): v is WorkspaceMode {
  return typeof v === "string" && (WORKSPACE_MODES as readonly string[]).includes(v);
}

/** Validate an --iterations value (string from the CLI or number from TOML). */
export function parseIterations(v: unknown, label = "--iterations"): { ok: true; value: number } | { ok: false; error: string } {
  const raw = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim() : "";
  const n = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n < 1) {
    return { ok: false, error: `${label} must be a positive integer (got "${String(v)}")` };
  }
  return { ok: true, value: n };
}

/**
 * Parse CLI flags over `defaults` (usually from `.ralph.toml`). Pure — never exits the process;
 * callers decide how to report errors.
 */
export function parseCliArgs(argv: string[], defaults: ConfigDefaults = {}): ParseResult {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        iterations: { type: "string", short: "n" },
        yolobox: { type: "boolean" },
        "prd-dir": { type: "string" },
        "workspace-mode": { type: "string" },
        "workspace-dir": { type: "string" },
        help: { type: "boolean", short: "h", default: false },
      },
      strict: true,
      allowPositionals: false,
      // --no-yolobox turns off a `yolobox = true` from .ralph.toml.
      allowNegative: true,
    }));
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  let iterations = defaults.iterations ?? DEFAULT_ITERATIONS;
  if (values.iterations !== undefined) {
    const r = parseIterations(values.iterations);
    if (!r.ok) return r;
    iterations = r.value;
  }

  let workspaceMode = defaults.workspaceMode ?? DEFAULT_WORKSPACE_MODE;
  if (values["workspace-mode"] !== undefined) {
    const raw = values["workspace-mode"].trim();
    if (!isWorkspaceMode(raw)) {
      return { ok: false, error: `--workspace-mode must be one of ${WORKSPACE_MODES.join(", ")} (got "${raw}")` };
    }
    workspaceMode = raw;
  }

  const prdDir = values["prd-dir"]?.trim() || defaults.prdDir || DEFAULT_PRD_DIR;
  const workspaceDir = values["workspace-dir"]?.trim() || defaults.workspaceDir || DEFAULT_WORKSPACE_DIR;

  return {
    ok: true,
    options: {
      iterations,
      yolobox: values.yolobox ?? defaults.yolobox ?? false,
      prdDir,
      workspaceMode,
      workspaceDir,
      help: values.help ?? false,
    },
  };
}

/** Full `--help` text. Kept here (not in index.tsx) so it can be tested without starting the TUI. */
export const USAGE = `ralph — run Claude agents on PRDs from a multi-tab terminal UI

Usage: ralph [options]

Options:
  -n, --iterations <n>        Max iterations per agent (default: ${DEFAULT_ITERATIONS})
      --yolobox               Run agents inside the yolobox sandbox (--no-yolobox to turn off)
      --prd-dir <path>        PRD directory to scan (default: ${DEFAULT_PRD_DIR})
      --workspace-mode <mode> Where each agent works: none, worktree or copy-on-write
                              (default: ${DEFAULT_WORKSPACE_MODE})
      --workspace-dir <path>  Root for agent workspaces (default: ${DEFAULT_WORKSPACE_DIR})
  -h, --help                  Show this help

A PRD is any subdirectory of --prd-dir that contains a project.md.
Each agent runs claude repeatedly until it outputs the COMPLETE signal with
no open tasks left in project.md, or until it reaches the iteration limit.

Workspace modes:
  none           Agents work directly in the current directory.
  worktree       Each agent gets a git worktree on branch ralph/<prd> under
                 <workspace-dir>/<repo>/<prd>. Only committed files are present
                 (the PRD folder is copied in if it isn't committed yet).
  copy-on-write  Each agent gets a copy-on-write clone of the whole repo
                 (cp -c on APFS, --reflink on Linux), including uncommitted
                 files and node_modules, on branch ralph/<prd>.
  Workspaces are kept after the agent finishes and reused when the same PRD
  is spawned again.

Config file:
  A .ralph.toml in the current directory sets defaults for any flag.
  Flags passed on the command line override it. Example:

    iterations = 20
    yolobox = true
    prd-dir = "prd/active"
    workspace-mode = "worktree"
    workspace-dir = "~/.ralph"

Keys:
  c         Spawn an agent (pick a PRD)
  [ ] ← →   Switch tabs
  x         Close the active tab (stops its agent)
  q, ^C     Quit (asks first if agents are still running)
  Esc       Close the PRD picker

Examples:
  ralph
  ralph --yolobox --iterations 20
  ralph --prd-dir prd/active
  ralph --workspace-mode copy-on-write`;
