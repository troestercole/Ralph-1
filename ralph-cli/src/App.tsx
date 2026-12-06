import { useCallback, useMemo, useRef, useState } from "react";
import { AgentPanel } from "./components/AgentPanel.tsx";
import { EmptyState } from "./components/EmptyState.tsx";
import { QuitConfirm } from "./components/QuitConfirm.tsx";
import { SpawnModal } from "./components/SpawnModal.tsx";
import { TabBar } from "./components/TabBar.tsx";
import { StatusBar, formatCost } from "./components/StatusBar.tsx";
import { useAgentManager } from "./hooks/useAgentManager.ts";
import type { AgentManager, ManagerOptions, ManagerState } from "./lib/agentManager.ts";
import { STATUS_COLOR, STATUS_ICON } from "./lib/status.ts";
import { useKeyboard, useRenderer, useTerminalDimensions } from "@opentui/react";
import { globalKeyAction } from "./lib/keys.ts";
import type { WorkspaceMode } from "./lib/args.ts";
import { BORDER_STYLE, COLORS } from "./lib/theme.ts";

export { STATUS_COLOR, STATUS_ICON, formatCost };

export interface AppProps {
  iterations: number;
  useYolobox: boolean;
  prdDir: string;
  /** Workspace mode shown in the empty state; "none" (default) runs agents in place. */
  workspaceMode?: WorkspaceMode;
  /** Creates each agent's workspace (worktree / copy-on-write mode). */
  prepareWorkspace?: ManagerOptions["prepareWorkspace"];
  /** Injected for tests (fake spawner). */
  createRunner?: ManagerOptions["createRunner"];
}

/** Root component: owns the AgentManager and renders the layout. */
export function App({ iterations, useYolobox, prdDir, workspaceMode, prepareWorkspace, createRunner }: AppProps) {
  const { manager, state } = useAgentManager({
    maxIterations: iterations,
    yolobox: useYolobox,
    prepareWorkspace,
    createRunner,
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmQuitOpen, setConfirmQuitOpen] = useState(false);
  const renderer = useRenderer();
  const quitting = useRef(false);
  // Kill every agent, then tear down the terminal. Never process.exit().
  const quit = useCallback(async () => {
    if (quitting.current) return;
    quitting.current = true;
    await manager.stopAll();
    renderer.destroy();
  }, [manager, renderer]);
  // q / Ctrl+C: ask first when agents are still running. A second Ctrl+C while the dialog is open quits.
  const requestQuit = useCallback(() => {
    if (confirmQuitOpen || manager.getState().runningCount === 0) {
      void quit();
      return;
    }
    setModalOpen(false);
    setConfirmQuitOpen(true);
  }, [confirmQuitOpen, manager, quit]);
  return (
    <AppLayout
      manager={manager}
      state={state}
      prdDir={prdDir}
      useYolobox={useYolobox}
      workspaceMode={workspaceMode}
      modalOpen={modalOpen}
      onOpenModal={() => setModalOpen(true)}
      onCloseModal={() => setModalOpen(false)}
      onQuit={requestQuit}
      confirmQuitOpen={confirmQuitOpen}
      onConfirmQuit={() => void quit()}
      onCancelQuit={() => setConfirmQuitOpen(false)}
    />
  );
}

export interface AppLayoutProps {
  manager: AgentManager;
  state: ManagerState;
  prdDir: string;
  useYolobox: boolean;
  workspaceMode?: WorkspaceMode;
  /** Spawn modal visibility (owned by App; the `c` shortcut calls onOpenModal). */
  modalOpen?: boolean;
  onOpenModal?: () => void;
  onCloseModal?: () => void;
  /** Called on `q` / Ctrl+C. App stops all agents and destroys the renderer. */
  onQuit?: () => void;
  /** Quit confirmation dialog (shown by App when quitting with running agents). */
  confirmQuitOpen?: boolean;
  onConfirmQuit?: () => void;
  onCancelQuit?: () => void;
}

/**
 * Three-row layout: tab bar (top), content area (active agent or empty state), status bar (bottom).
 */
export function AppLayout({
  manager,
  state,
  prdDir,
  useYolobox,
  workspaceMode,
  modalOpen = false,
  onOpenModal,
  onCloseModal,
  onQuit,
  confirmQuitOpen = false,
  onConfirmQuit,
  onCancelQuit,
}: AppLayoutProps) {
  // Either overlay owns the keyboard while open.
  const overlayOpen = modalOpen || confirmQuitOpen;
  const { width } = useTerminalDimensions();
  // Global shortcuts: c (spawn modal), x (close tab), q / Ctrl+C (quit).
  // [ ] ← → are handled by the focused <tab-select>; Escape by the modal / quit dialog.
  useKeyboard((key) => {
    switch (globalKeyAction(key, overlayOpen)) {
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
        focused={!overlayOpen}
        width={width}
      />
      <box flexGrow={1} flexDirection="column" border borderStyle={BORDER_STYLE} borderColor={COLORS.border}>
        {active ? <AgentPanel key={active.id} runner={active.runner} /> : <EmptyState prdDir={prdDir} useYolobox={useYolobox} workspaceMode={workspaceMode} />}
      </box>
      <StatusBar active={active} totalCostUsd={state.totalCostUsd} runningCount={state.runningCount} width={width} />
      {modalOpen && !confirmQuitOpen && (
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
      {confirmQuitOpen && (
        <QuitConfirm
          runningCount={state.runningCount}
          onConfirm={() => onConfirmQuit?.()}
          onCancel={() => onCancelQuit?.()}
        />
      )}
    </box>
  );
}
