import { TextAttributes } from "@opentui/core";
import type { AgentSummary } from "../lib/agentManager.ts";
import { STATUS_COLOR, STATUS_ICON } from "../lib/status.ts";

export const KEY_HINTS = "c new | x close | [/] tabs | q quit";
/** Compact hints for terminals too narrow for KEY_HINTS on its own row. */
export const SHORT_KEY_HINTS = "c new x close [] tabs q quit";

/** Horizontal padding (left + right) of the bar. */
const PADDING = 2;
/** Minimum gap between the left info and the right-aligned hints in single-row mode. */
const GAP = 2;

export function formatCost(usd: number): string {
  return `$${usd.toFixed(2)}`;
}

/** Left-hand progress text, e.g. "snackbar-webshop — Iter 3/30". Pure. */
export function formatProgress(active: AgentSummary | undefined): string {
  if (!active) return "No agent selected";
  return `${active.name} — Iter ${active.iteration}/${active.maxIterations}`;
}

/** Plain text of the left-hand info (icon, progress, cost, running count). Pure. */
export function statusInfoText(active: AgentSummary | undefined, totalCostUsd: number, runningCount: number): string {
  const icon = active ? `${STATUS_ICON[active.status]} ` : "";
  const running = runningCount > 0 ? ` | ${runningCount} running` : "";
  return `${icon}${formatProgress(active)} | ${formatCost(totalCostUsd)}${running}`;
}

export interface StatusBarLayout {
  /** true → info and hints on separate rows (bar is 2 rows tall). */
  stacked: boolean;
  hints: string;
  height: number;
}

/**
 * Decide how the bar fits in `width` columns. Pure.
 * - Wide: one row, info left, hints right.
 * - Narrow: info on row 1, hints on row 2 (short hints if the full ones don't fit).
 * Unknown width → single row.
 */
export function statusBarLayout(infoText: string, width?: number): StatusBarLayout {
  if (width === undefined || infoText.length + GAP + KEY_HINTS.length + PADDING <= width) {
    return { stacked: false, hints: KEY_HINTS, height: 1 };
  }
  const hints = KEY_HINTS.length + PADDING <= width ? KEY_HINTS : SHORT_KEY_HINTS;
  return { stacked: true, hints, height: 2 };
}

export interface StatusBarProps {
  /** The agent shown in the active tab, if any. */
  active: AgentSummary | undefined;
  /** Sum of cost across all agents (including finished ones). */
  totalCostUsd: number;
  /** Number of agents still running. */
  runningCount: number;
  /** Terminal width (from useTerminalDimensions). Narrow widths stack the bar onto 2 rows. */
  width?: number;
}

/**
 * Bottom bar: active tab status icon + progress, total cost and running count on the left,
 * keyboard hints on the right. Stacks vertically when the terminal is too narrow.
 */
export function StatusBar({ active, totalCostUsd, runningCount, width }: StatusBarProps) {
  const layout = statusBarLayout(statusInfoText(active, totalCostUsd, runningCount), width);
  return (
    <box
      height={layout.height}
      flexShrink={0}
      flexDirection={layout.stacked ? "column" : "row"}
      justifyContent="space-between"
      paddingLeft={1}
      paddingRight={1}
    >
      <text wrapMode="none">
        {active && <span fg={STATUS_COLOR[active.status]}>{`${STATUS_ICON[active.status]} `}</span>}
        {formatProgress(active)}
        <span fg="#888888">{` | ${formatCost(totalCostUsd)}`}</span>
        {runningCount > 0 && <span fg="#888888">{` | ${runningCount} running`}</span>}
      </text>
      <text wrapMode="none" attributes={TextAttributes.DIM}>
        {layout.hints}
      </text>
    </box>
  );
}
