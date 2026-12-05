import { TextAttributes } from "@opentui/core";
import type { AgentSummary } from "../lib/agentManager.ts";
import { STATUS_COLOR, STATUS_ICON } from "../lib/status.ts";

export const KEY_HINTS = "c new | x close | [/] tabs | q quit";

export function formatCost(usd: number): string {
  return `$${usd.toFixed(2)}`;
}

/** Left-hand progress text, e.g. "snackbar-webshop — Iter 3/30". Pure. */
export function formatProgress(active: AgentSummary | undefined): string {
  if (!active) return "No agent selected";
  return `${active.name} — Iter ${active.iteration}/${active.maxIterations}`;
}

export interface StatusBarProps {
  /** The agent shown in the active tab, if any. */
  active: AgentSummary | undefined;
  /** Sum of cost across all agents (including finished ones). */
  totalCostUsd: number;
  /** Number of agents still running. */
  runningCount: number;
}

/**
 * Bottom bar: active tab status icon + progress, total cost and running count on the left,
 * keyboard hints on the right.
 */
export function StatusBar({ active, totalCostUsd, runningCount }: StatusBarProps) {
  return (
    <box height={1} flexDirection="row" justifyContent="space-between" paddingLeft={1} paddingRight={1}>
      <text>
        {active && <span fg={STATUS_COLOR[active.status]}>{`${STATUS_ICON[active.status]} `}</span>}
        {formatProgress(active)}
        <span fg="#888888">{` | ${formatCost(totalCostUsd)}`}</span>
        {runningCount > 0 && <span fg="#888888">{` | ${runningCount} running`}</span>}
      </text>
      <text attributes={TextAttributes.DIM}>{KEY_HINTS}</text>
    </box>
  );
}
