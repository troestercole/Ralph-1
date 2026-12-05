import { TextAttributes } from "@opentui/core";
import { useCallback, useMemo, useRef, useState } from "react";
import { AgentPanel } from "./components/AgentPanel.tsx";
import { SpawnModal } from "./components/SpawnModal.tsx";
import { TabBar } from "./components/TabBar.tsx";
import { StatusBar, formatCost } from "./components/StatusBar.tsx";
import { useAgentManager } from "./hooks/useAgentManager.ts";
import type { AgentManager, ManagerOptions, ManagerState } from "./lib/agentManager.ts";
import { STATUS_COLOR, STATUS_ICON } from "./lib/status.ts";
import { useKeyboard, useRenderer, useTerminalDimensions } from "@opentui/react";
import { globalKeyAction } from "./lib/keys.ts";

export { STATUS_COLOR, STATUS_ICON, formatCost };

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
  const renderer = useRenderer();
  const quitting = useRef(false);
  // Kill every agent, then tear down the terminal. Never process.exit().
  const quit = useCallback(async () => {
    if (quitting.current) return;
    quitting.current = true;
    await manager.stopAll();
    renderer.destroy();
  }, [manager, renderer]);
  return (
    <AppLayout
      manager={manager}
      state={state}
      prdDir={prdDir}
      useYolobox={useYolobox}
      modalOpen={modalOpen}
      onOpenModal={() => setModalOpen(true)}
      onCloseModal={() => setModalOpen(false)}
      onQuit={quit}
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
  /** Called on `q` / Ctrl+C. App stops all agents and destroys the renderer. */
  onQuit?: () => void;
}

/**
 * Three-row layout: tab bar (top), content area (active agent or empty state), status bar (bottom).
 */
export function AppLayout({
  manager,
  state,
  prdDir,
  useYolobox,
  modalOpen = false,
  onOpenModal,
  onCloseModal,
  onQuit,
}: AppLayoutProps) {
  const { width } = useTerminalDimensions();
  // Global shortcuts: c (spawn modal), x (close tab), q / Ctrl+C (quit).
  // [ ] ← → are handled by the focused <tab-select>; Escape by the modal.
  useKeyboard((key) => {
    switch (globalKeyAction(key, modalOpen)) {
      case "open-modal":
        onOpenModal?.();
        break;
      case "close-tab":
        void manager.removeActive();
        break;
      case "quit":
        onQuit?.();
        break;
    }
  });
  const active = state.activeIndex >= 0 ? state.agents[state.activeIndex] : undefined;
  const runningDirs = useMemo(
    () => new Set(state.agents.filter((a) => a.status === "running").map((a) => a.runner.getState().prd.dir)),
    [state.agents],
  );
  return (
    <box flexDirection="column" flexGrow={1}>
      <TabBar
        agents={state.agents}
        activeIndex={state.activeIndex}
        onChange={(i) => manager.setActiveIndex(i)}
        focused={!modalOpen}
        width={width}
      />
      <box flexGrow={1} flexDirection="column" border borderStyle="single" borderColor="#555555">
        {active ? <AgentPanel key={active.id} runner={active.runner} /> : <EmptyState prdDir={prdDir} useYolobox={useYolobox} />}
      </box>
      <StatusBar active={active} totalCostUsd={state.totalCostUsd} runningCount={state.runningCount} />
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

function EmptyState({ prdDir, useYolobox }: { prdDir: string; useYolobox: boolean }) {
  return (
    <box alignItems="center" justifyContent="center" flexGrow={1}>
      <text attributes={TextAttributes.DIM}>No agents running.</text>
      <text attributes={TextAttributes.DIM}>Press c to spawn a new agent.</text>
      <text attributes={TextAttributes.DIM}>{`${prdDir}${useYolobox ? " · yolobox" : ""}`}</text>
    </box>
  );
}

