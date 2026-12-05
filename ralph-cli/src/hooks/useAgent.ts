import { useSyncExternalStore } from "react";
import type { AgentRunner } from "../lib/agent";
import type { AgentState } from "../types";

/**
 * Subscribe a component to one agent's state. The runner owns the child process and
 * iteration loop (see `lib/agent.ts`); create it with `new AgentRunner(...)` — typically via
 * useAgentManager — and stop it with `runner.stop()` on tab close / quit.
 */
export function useAgent(runner: AgentRunner): AgentState {
  return useSyncExternalStore(runner.subscribe, runner.getState, runner.getState);
}
