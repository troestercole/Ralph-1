import type { AgentState, LogEntry, Prd } from "../types";
import { countOpenTasks } from "./discover";
import { hasCompleteSignal, messageToEntries } from "./parser";
import { spawnAgentProcess, type ProcessExit, type ProcessHandle, type RunOptions } from "./process";
import { buildPrompt } from "./prompt";
import type { PreparedWorkspace } from "./workspace";

/** Keep memory bounded for long runs; older entries are dropped. */
export const MAX_LOG_ENTRIES = 5000;

export type Spawner = (prompt: string, opts: RunOptions & { yolobox?: boolean }) => ProcessHandle;

export interface AgentOptions {
  id: string;
  prd: Prd;
  maxIterations: number;
  yolobox?: boolean;
  /** Working directory for the child (and for prompt `@` paths). Defaults to process.cwd(). */
  cwd?: string;
  /**
   * Creates an isolated workspace before the first iteration (worktree / copy-on-write mode).
   * When set, the agent runs in the workspace's cwd and reads the PRD from inside it;
   * `state.prd` keeps the original PRD so the UI still identifies it.
   */
  prepareWorkspace?: (prd: Prd) => Promise<PreparedWorkspace>;
  /** Injected for tests. */
  spawn?: Spawner;
  countOpenTasks?: (prd: Prd) => number;
}

/**
 * Runs the Ralph iteration loop for one PRD, independent of React.
 * Each iteration spawns claude/yolobox and streams parsed output into `logs`.
 * The agent stops as `complete` only when the final result carries the COMPLETE signal AND
 * project.md has no open tasks; otherwise it keeps iterating up to `maxIterations` (`stopped`).
 * A failed iteration (spawn error, or non-zero exit without a result) ends it as `error`.
 */
export class AgentRunner {
  private state: AgentState;
  private listeners = new Set<() => void>();
  private handle: ProcessHandle | null = null;
  private stopping = false;
  private stderrBuf = "";
  private readonly opts: AgentOptions;
  /** Resolves when the loop has finished (any terminal status). */
  readonly finished: Promise<AgentState>;

  constructor(opts: AgentOptions) {
    this.opts = opts;
    this.state = {
      id: opts.id,
      prd: opts.prd,
      status: "running",
      iteration: 0,
      maxIterations: opts.maxIterations,
      costUsd: 0,
      logs: [],
    };
    this.finished = this.run();
  }

  getState = (): AgentState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Kill the running iteration (SIGTERM, then SIGKILL) and stop the loop. */
  async stop(timeoutMs?: number): Promise<void> {
    if (this.stopping) return void (await this.finished);
    this.stopping = true;
    await this.handle?.kill(timeoutMs);
    await this.finished;
  }

  private update(patch: Partial<AgentState>, newLogs: LogEntry[] = []) {
    let logs = this.state.logs;
    if (newLogs.length) {
      logs = logs.concat(newLogs);
      if (logs.length > MAX_LOG_ENTRIES) logs = logs.slice(logs.length - MAX_LOG_ENTRIES);
    }
    this.state = { ...this.state, ...patch, logs };
    for (const l of this.listeners) l();
  }

  private log(...entries: LogEntry[]) {
    this.update({}, entries);
  }

  private onStderr = (text: string) => {
    this.stderrBuf += text;
    const lines = this.stderrBuf.split("\n");
    this.stderrBuf = lines.pop() ?? "";
    const entries = lines.filter((l) => l.trim()).map((text): LogEntry => ({ kind: "error", text }));
    if (entries.length) this.log(...entries);
  };

  private flushStderr() {
    if (this.stderrBuf.trim()) this.log({ kind: "error", text: this.stderrBuf });
    this.stderrBuf = "";
  }

  private async run(): Promise<AgentState> {
    const { maxIterations, yolobox } = this.opts;
    let { prd, cwd = process.cwd() } = this.opts;
    const spawn = this.opts.spawn ?? spawnAgentProcess;
    const openTasks = this.opts.countOpenTasks ?? countOpenTasks;

    if (this.opts.prepareWorkspace) {
      this.log({ kind: "info", text: "Preparing workspace…" });
      let ws: PreparedWorkspace;
      try {
        ws = await this.opts.prepareWorkspace(prd);
      } catch (err) {
        const reason = `Workspace setup failed: ${err instanceof Error ? err.message : String(err)}`;
        this.update({ status: "error", reason }, [{ kind: "error", text: reason }]);
        return this.state;
      }
      ({ prd, cwd } = ws);
      this.update({ workspace: { path: ws.path, branch: ws.branch } }, [
        {
          kind: "info",
          text: `${ws.reused ? "Reusing" : "Created"} ${ws.mode} workspace ${ws.path}${ws.branch ? ` (branch ${ws.branch})` : ""}`,
        },
        ...ws.notes.map((text): LogEntry => ({ kind: "info", text })),
      ]);
    }

    const prompt = buildPrompt(prd, cwd);

    for (let i = 1; i <= maxIterations; i++) {
      if (this.stopping) break;
      this.update({ iteration: i }, [{ kind: "info", text: `--- Iteration ${i} of ${maxIterations} ---` }]);

      this.handle = spawn(prompt, {
        yolobox,
        cwd,
        onMessage: (msg) => {
          const entries = messageToEntries(msg);
          if (entries.length) this.log(...entries);
        },
        onStderr: this.onStderr,
      });
      const exit: ProcessExit = await this.handle.done;
      this.handle = null;
      this.flushStderr();

      const cost = Number(exit.result?.total_cost_usd);
      if (Number.isFinite(cost)) this.update({ costUsd: this.state.costUsd + cost });

      if (this.stopping || exit.killed) break;

      if (exit.spawnError || (exit.code !== 0 && !exit.result)) {
        const reason = exit.spawnError
          ? `Failed to start ${yolobox ? "yolobox" : "claude"}: ${exit.spawnError.message}`
          : `Process exited with ${exit.code !== null ? `code ${exit.code}` : `signal ${exit.signal}`}`;
        this.update({ status: "error", reason }, [{ kind: "error", text: `Error in iteration ${i}: ${reason}` }]);
        return this.state;
      }

      if (exit.result && hasCompleteSignal(exit.result)) {
        const remaining = openTasks(prd);
        if (remaining === 0) {
          this.update({ status: "complete" }, [{ kind: "info", text: `All tasks complete after ${i} iteration(s).` }]);
          return this.state;
        }
        this.log({
          kind: "info",
          text:
            remaining < 0
              ? "Agent signalled COMPLETE but project.md could not be read; continuing."
              : `Agent signalled COMPLETE but ${remaining} task(s) are still unchecked; continuing.`,
        });
      }
    }

    if (this.stopping) {
      this.update({ status: "stopped", reason: "Killed by user" }, [{ kind: "info", text: "Agent stopped." }]);
    } else {
      this.update({ status: "stopped", reason: `Reached max iterations (${maxIterations})` }, [
        { kind: "info", text: `Reached max iterations (${maxIterations}).` },
      ]);
    }
    return this.state;
  }
}
