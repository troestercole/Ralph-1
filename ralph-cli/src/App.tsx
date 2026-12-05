import { TextAttributes } from "@opentui/core";
import { useMemo, useState } from "react";
import { AgentPanel } from "./components/AgentPanel.tsx";
import { SpawnModal } from "./components/SpawnModal.tsx";
import { useAgentManager } from "./hooks/useAgentManager.ts";
import type { AgentManager, AgentSummary, ManagerOptions, ManagerState } from "./lib/agentManager.ts";
import { STATUS_COLOR, STATUS_ICON } from "./lib/status.ts";

export { STATUS_COLOR, STATUS_ICON };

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
  const [modalOpen, setModalOpen] = useState(false);
  return (
    <AppLayout
      manager={manager}
      state={state}
      prdDir={prdDir}
      useYolobox={useYolobox}
      modalOpen={modalOpen}
      onOpenModal={() => setModalOpen(true)}
      onCloseModal={() => setModalOpen(false)}
    />
  );
}

export interface AppLayoutProps {
  manager: AgentManager;
  state: ManagerState;
  prdDir: string;
  useYolobox: boolean;
  /** Spawn modal visibility (owned by App; the `c` shortcut calls onOpenModal). */
  modalOpen?: boolean;
  onOpenModal?: () => void;
  onCloseModal?: () => void;
}

/**
 * Three-row layout: tab bar (top), content area (active agent or empty state), status bar (bottom).
 * The tab bar and status bar regions are placeholders that TabBar / StatusBar replace.
 */
export function AppLayout({ manager, state, prdDir, useYolobox, modalOpen = false, onCloseModal }: AppLayoutProps) {
  const active = state.activeIndex >= 0 ? state.agents[state.activeIndex] : undefined;
  const runningDirs = useMemo(
    () => new Set(state.agents.filter((a) => a.status === "running").map((a) => a.runner.getState().prd.dir)),
    [state.agents],
  );
  return (
    <box flexDirection="column" flexGrow={1}>
      <TabBarRegion state={state} />
      <box flexGrow={1} flexDirection="column" border borderStyle="single" borderColor="#555555">
        {active ? <AgentPanel key={active.id} runner={active.runner} /> : <EmptyState prdDir={prdDir} useYolobox={useYolobox} />}
      </box>
      <StatusBarRegion state={state} active={active} />
      {modalOpen && (
        <SpawnModal
          prdDir={prdDir}
          runningDirs={runningDirs}
          onClose={() => onCloseModal?.()}
          onSpawn={(prd) => {
            manager.spawnAgent(prd);
            onCloseModal?.();
          }}
        />
      )}
    </box>
  );
}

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
