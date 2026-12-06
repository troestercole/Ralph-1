import type { AgentStatus, Prd } from "../types";
import { AgentRunner, type AgentOptions } from "./agent";

/** Lightweight per-tab info; changes only when status/iteration/cost change (not on every log line). */
export interface AgentSummary {
  id: string;
  name: string;
  status: AgentStatus;
  iteration: number;
  maxIterations: number;
  costUsd: number;
  runner: AgentRunner;
}

/** Immutable snapshot of the whole tab set, as rendered by the UI. */
export interface ManagerState {
  agents: AgentSummary[];
  activeId: string | null;
  /** -1 when there are no tabs. */
  activeIndex: number;
  /** Cost of every agent spawned this session, including tabs that have since been closed. */
  totalCostUsd: number;
  runningCount: number;
}

export interface ManagerOptions {
  maxIterations: number;
  yolobox?: boolean;
  cwd?: string;
  /** Set in worktree / copy-on-write mode; passed to every AgentRunner. */
  prepareWorkspace?: AgentOptions["prepareWorkspace"];
  /** Injected for tests. */
  createRunner?: (opts: AgentOptions) => AgentRunner;
}

const EMPTY: ManagerState = { agents: [], activeId: null, activeIndex: -1, totalCostUsd: 0, runningCount: 0 };

function summarize(runner: AgentRunner): AgentSummary {
  const s = runner.getState();
  return {
    id: s.id,
    name: s.prd.name,
    status: s.status,
    iteration: s.iteration,
    maxIterations: s.maxIterations,
    costUsd: s.costUsd,
    runner,
  };
}

function sameSummary(a: AgentSummary, b: AgentSummary) {
  return a.status === b.status && a.iteration === b.iteration && a.costUsd === b.costUsd;
}

/**
 * Owns the collection of AgentRunners (one per tab) and the active tab, independent of React.
 * Closing a tab removes it immediately and kills its process in the background; `stopAll()`
 * kills everything still running and waits for pending kills (use on quit).
 */
export class AgentManager {
  private state: ManagerState = EMPTY;
  private listeners = new Set<() => void>();
  private unsubs = new Map<string, () => void>();
  private pendingStops = new Set<Promise<void>>();
  private nextId = 1;
  /** Cost already spent by agents whose tabs were closed; keeps the session total from dropping. */
  private closedCostUsd = 0;
  private readonly opts: ManagerOptions;

  constructor(opts: ManagerOptions) {
    this.opts = opts;
  }

  getState = (): ManagerState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Start a new agent for `prd` in a new tab and focus it. The same PRD may be spawned twice. */
  spawnAgent = (prd: Prd): AgentRunner => {
    const id = `agent-${this.nextId++}`;
    const create = this.opts.createRunner ?? ((o: AgentOptions) => new AgentRunner(o));
    const runner = create({
      id,
      prd,
      maxIterations: this.opts.maxIterations,
      yolobox: this.opts.yolobox,
      cwd: this.opts.cwd,
      prepareWorkspace: this.opts.prepareWorkspace,
    });
    this.unsubs.set(id, runner.subscribe(() => this.onRunnerChange(id)));
    this.commit([...this.state.agents, summarize(runner)], id);
    return runner;
  };

  /**
   * Close a tab. Focus moves to the next tab, or the previous one if it was the last.
   * Returns a promise that resolves once the agent's process has exited.
   */
  removeAgent = (id: string): Promise<void> => {
    const { agents, activeId } = this.state;
    const idx = agents.findIndex((a) => a.id === id);
    if (idx < 0) return Promise.resolve();
    const { runner } = agents[idx]!;
    this.unsubs.get(id)?.();
    this.unsubs.delete(id);

    const costAtClose = runner.getState().costUsd;
    this.closedCostUsd += costAtClose;

    const rest = agents.filter((a) => a.id !== id);
    let nextActive = activeId;
    if (activeId === id) nextActive = (rest[idx] ?? rest[idx - 1])?.id ?? null;
    this.commit(rest, nextActive);

    const stop = runner
      .stop()
      .then(() => {
        // A result can still land between SIGTERM and exit; count whatever it added.
        const late = runner.getState().costUsd - costAtClose;
        if (late > 0) {
          this.closedCostUsd += late;
          this.commit(this.state.agents, this.state.activeId);
        }
      })
      .finally(() => this.pendingStops.delete(stop));
    this.pendingStops.add(stop);
    return stop;
  };

  /** Close the active tab, if any. */
  removeActive = (): Promise<void> =>
    this.state.activeId ? this.removeAgent(this.state.activeId) : Promise.resolve();

  setActive = (id: string): void => {
    if (id !== this.state.activeId && this.state.agents.some((a) => a.id === id)) {
      this.commit(this.state.agents, id);
    }
  };

  setActiveIndex = (index: number): void => {
    const a = this.state.agents[index];
    if (a) this.setActive(a.id);
  };

  /** Move focus by `delta` tabs, wrapping around. */
  cycle = (delta: number): void => {
    const n = this.state.agents.length;
    if (n === 0) return;
    const i = (((this.state.activeIndex + delta) % n) + n) % n;
    this.setActiveIndex(i);
  };

  nextTab = (): void => this.cycle(1);
  prevTab = (): void => this.cycle(-1);

  /** Kill every agent and wait for all processes (including earlier closed tabs) to exit. */
  stopAll = async (): Promise<void> => {
    await Promise.all([...this.state.agents.map((a) => a.runner.stop()), ...this.pendingStops]);
  };

  private onRunnerChange(id: string) {
    const idx = this.state.agents.findIndex((a) => a.id === id);
    if (idx < 0) return;
    const prev = this.state.agents[idx]!;
    const next = summarize(prev.runner);
    if (sameSummary(prev, next)) return;
    const agents = this.state.agents.slice();
    agents[idx] = next;
    this.commit(agents, this.state.activeId);
  }

  private commit(agents: AgentSummary[], activeId: string | null) {
    const activeIndex = agents.findIndex((a) => a.id === activeId);
    this.state = {
      agents,
      activeId: activeIndex >= 0 ? activeId : null,
      activeIndex,
      totalCostUsd: agents.reduce((sum, a) => sum + a.costUsd, this.closedCostUsd),
      runningCount: agents.filter((a) => a.status === "running").length,
    };
    for (const l of this.listeners) l();
  }
}
