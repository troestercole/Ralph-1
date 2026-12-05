import { TextAttributes } from "@opentui/core";
import { useAgent } from "./hooks/useAgent.ts";
import { useAgentManager } from "./hooks/useAgentManager.ts";
import type { AgentManager, AgentSummary, ManagerOptions, ManagerState } from "./lib/agentManager.ts";
import type { AgentStatus } from "./types.ts";

export interface AppProps {
  iterations: number;
  useYolobox: boolean;
  prdDir: string;
  /** Injected for tests (fake spawner). */
  createRunner?: ManagerOptions["createRunner"];
}

/** Root component: owns the AgentManager and renders the layout. */
export function App({ iterations, useYolobox, prdDir, createRunner }: AppProps) {
  const { manager, state } = useAgentManager({ maxIterations: iterations, yolobox: useYolobox, createRunner });
  return <AppLayout manager={manager} state={state} prdDir={prdDir} useYolobox={useYolobox} />;
}

export interface AppLayoutProps {
  manager: AgentManager;
  state: ManagerState;
  prdDir: string;
  useYolobox: boolean;
}

/**
 * Three-row layout: tab bar (top), content area (active agent or empty state), status bar (bottom).
 * The regions are placeholders that the dedicated TabBar / AgentPanel / StatusBar components replace.
 */
export function AppLayout({ state, prdDir, useYolobox }: AppLayoutProps) {
  const active = state.activeIndex >= 0 ? state.agents[state.activeIndex] : undefined;
  return (
    <box flexDirection="column" flexGrow={1}>
      <TabBarRegion state={state} />
      <box flexGrow={1} flexDirection="column" border borderStyle="single" borderColor="#555555">
        {active ? <ActiveAgentRegion key={active.id} summary={active} /> : <EmptyState prdDir={prdDir} useYolobox={useYolobox} />}
      </box>
      <StatusBarRegion state={state} active={active} />
    </box>
  );
}

export const STATUS_ICON: Record<AgentStatus, string> = {
  running: "●",
  complete: "✓",
  error: "✗",
  stopped: "■",
};

export const STATUS_COLOR: Record<AgentStatus, string> = {
  running: "#22c55e",
  complete: "#22c55e",
  error: "#ef4444",
  stopped: "#eab308",
};

function TabBarRegion({ state }: { state: ManagerState }) {
  if (state.agents.length === 0) {
    return (
      <box height={1} paddingLeft={1}>
        <text attributes={TextAttributes.DIM}>Ralph — no agents</text>
      </box>
    );
  }
  return (
    <box height={1} flexDirection="row" paddingLeft={1}>
      {state.agents.map((a, i) => (
        <text
          key={a.id}
          fg={i === state.activeIndex ? undefined : "#888888"}
          attributes={i === state.activeIndex ? TextAttributes.BOLD : TextAttributes.NONE}
        >
          {`[${a.name} `}
          <span fg={STATUS_COLOR[a.status]}>{STATUS_ICON[a.status]}</span>
          {"] "}
        </text>
      ))}
    </box>
  );
}

function ActiveAgentRegion({ summary }: { summary: AgentSummary }) {
  const agent = useAgent(summary.runner);
  return (
    <scrollbox flexGrow={1} stickyScroll stickyStart="bottom">
      {agent.logs.map((entry, i) => (
        <text key={i} attributes={TextAttributes.DIM}>
          {entry.kind === "info" || entry.kind === "error" || entry.kind === "text"
            ? entry.text
            : `[${entry.kind}]`}
        </text>
      ))}
    </scrollbox>
  );
}

function EmptyState({ prdDir, useYolobox }: { prdDir: string; useYolobox: boolean }) {
  return (
    <box alignItems="center" justifyContent="center" flexGrow={1}>
      <text attributes={TextAttributes.DIM}>No agents running.</text>
      <text attributes={TextAttributes.DIM}>Press c to spawn a new agent.</text>
      <text attributes={TextAttributes.DIM}>{`${prdDir}${useYolobox ? " · yolobox" : ""}`}</text>
    </box>
  );
}

export function formatCost(usd: number): string {
  return `$${usd.toFixed(2)}`;
}

const HINTS = "c new | x close | [/] tabs | q quit";

function StatusBarRegion({ state, active }: { state: ManagerState; active: AgentSummary | undefined }) {
  const left = active ? `${active.name} — Iter ${active.iteration}/${active.maxIterations}` : "No agent selected";
  return (
    <box height={1} flexDirection="row" paddingLeft={1} paddingRight={1}>
      <text>{left}</text>
      <text attributes={TextAttributes.DIM}>{` | ${formatCost(state.totalCostUsd)} | `}</text>
      <text attributes={TextAttributes.DIM}>{HINTS}</text>
    </box>
  );
}
