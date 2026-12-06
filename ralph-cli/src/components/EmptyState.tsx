import { TextAttributes } from "@opentui/core";
import { COLORS } from "../lib/theme.ts";
import type { WorkspaceMode } from "../lib/args.ts";

export interface EmptyStateProps {
  prdDir: string;
  useYolobox: boolean;
  workspaceMode?: WorkspaceMode;
}

/** One-line description of the run settings shown under the hint. */
export function emptyStateContext(prdDir: string, useYolobox: boolean, workspaceMode: WorkspaceMode = "none"): string {
  const ws = workspaceMode === "none" ? "" : ` · ${workspaceMode} workspaces`;
  return `PRDs from ${prdDir}${useYolobox ? " · yolobox sandbox" : ""}${ws}`;
}

/**
 * Centered placeholder for the content area when there are no agent tabs.
 * Shown at startup and again after the last tab is closed.
 */
export function EmptyState({ prdDir, useYolobox, workspaceMode }: EmptyStateProps) {
  return (
    <box flexGrow={1} flexDirection="column" alignItems="center" justifyContent="center">
      <text attributes={TextAttributes.BOLD}>No agents running.</text>
      <text>
        <span fg={COLORS.muted}>Press </span>
        <span fg={COLORS.accent} attributes={TextAttributes.BOLD}>
          c
        </span>
        <span fg={COLORS.muted}> to spawn a new agent.</span>
      </text>
      <text> </text>
      <text fg={COLORS.muted} attributes={TextAttributes.DIM}>{emptyStateContext(prdDir, useYolobox, workspaceMode)}</text>
    </box>
  );
}
