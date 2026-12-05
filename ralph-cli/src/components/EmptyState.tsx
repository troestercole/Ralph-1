import { TextAttributes } from "@opentui/core";

export interface EmptyStateProps {
  prdDir: string;
  useYolobox: boolean;
}

/** One-line description of the run settings shown under the hint. */
export function emptyStateContext(prdDir: string, useYolobox: boolean): string {
  return `PRDs from ${prdDir}${useYolobox ? " · yolobox sandbox" : ""}`;
}

/**
 * Centered placeholder for the content area when there are no agent tabs.
 * Shown at startup and again after the last tab is closed.
 */
export function EmptyState({ prdDir, useYolobox }: EmptyStateProps) {
  return (
    <box flexGrow={1} flexDirection="column" alignItems="center" justifyContent="center">
      <text attributes={TextAttributes.BOLD}>No agents running.</text>
      <text>
        <span fg="#888888">Press </span>
        <span fg="#00ffff" attributes={TextAttributes.BOLD}>
          c
        </span>
        <span fg="#888888"> to spawn a new agent.</span>
      </text>
      <text> </text>
      <text attributes={TextAttributes.DIM}>{emptyStateContext(prdDir, useYolobox)}</text>
    </box>
  );
}
