/** A PRD discovered in the PRD directory (a subdirectory containing project.md). */
export interface Prd {
  /** Directory name, used as the display name. */
  name: string;
  /** Absolute path to the PRD directory. */
  dir: string;
  /** Absolute path to project.md. */
  projectFile: string;
  /** Absolute path to progress.md (may not exist yet). */
  progressFile: string;
}

/** A display-ready log entry parsed from a Claude stream-json message. */
export type LogEntry =
  | { kind: "init"; sessionId: string; model: string; toolCount: number }
  | { kind: "thinking"; text: string; truncated: boolean }
  | { kind: "text"; text: string }
  | { kind: "tool"; name: string; detail: string }
  | { kind: "tool-result"; lines: string[]; moreLines: number }
  | { kind: "tool-error"; text: string }
  | {
      kind: "result";
      turns: number | null;
      durationMs: number | null;
      costUsd: number | null;
      isError: boolean;
      text: string;
    }
  /** Free-form line, e.g. stderr output or iteration markers. */
  | { kind: "info"; text: string }
  | { kind: "error"; text: string };

/** Lifecycle of an agent tab. */
export type AgentStatus = "running" | "complete" | "error" | "stopped";

/** Immutable snapshot of one agent, as rendered by the UI. */
export interface AgentState {
  id: string;
  prd: Prd;
  status: AgentStatus;
  /** Current (or last) iteration, 1-based. 0 before the first iteration starts. */
  iteration: number;
  maxIterations: number;
  /** Sum of `total_cost_usd` over all finished iterations. */
  costUsd: number;
  logs: LogEntry[];
  /** Why the agent ended up in `error`/`stopped`, if applicable. */
  reason?: string;
  /** Isolated workspace the agent runs in (worktree / copy-on-write mode), once prepared. */
  workspace?: { path: string; branch: string | null };
}
