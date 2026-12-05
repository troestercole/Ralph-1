import { useState, useSyncExternalStore } from "react";
import { AgentManager, type ManagerOptions, type ManagerState } from "../lib/agentManager";

/**
 * Create (once) and subscribe to the AgentManager that owns all agent tabs.
 * Re-renders only when tabs, focus, or an agent's status/iteration/cost change — per-tab logs
 * are read with `useAgent(summary.runner)` inside the tab's own component.
 * Options are read on first render only.
 */
export function useAgentManager(opts: ManagerOptions): { manager: AgentManager; state: ManagerState } {
  const [manager] = useState(() => new AgentManager(opts));
  const state = useSyncExternalStore(manager.subscribe, manager.getState, manager.getState);
  return { manager, state };
}
