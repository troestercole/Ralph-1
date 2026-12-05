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

/** Shorten `text` to at most `max` columns, ending in "…" when cut. Pure. */
export function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  if (max <= 0) return "";
  if (max === 1) return "…";
  return `${text.slice(0, max - 1)}…`;
}

/** Left-hand progress text, e.g. "snackbar-webshop — Iter 3/30". `name` overrides the agent name (for truncation). Pure. */
export function formatProgress(active: AgentSummary | undefined, name = active?.name): string {
  if (!active) return "No agent selected";
  return `${name} — Iter ${active.iteration}/${active.maxIterations}`;
}

/** Plain text of the left-hand info (icon, progress, cost, running count). Pure. */
export function statusInfoText(
  active: AgentSummary | undefined,
  totalCostUsd: number,
  runningCount: number,
  name = active?.name,
): string {
  const icon = active ? `${STATUS_ICON[active.status]} ` : "";
  const running = runningCount > 0 ? ` | ${runningCount} running` : "";
  return `${icon}${formatProgress(active, name)} | ${formatCost(totalCostUsd)}${running}`;
}

/** Fewest columns the PRD name is shrunk to before the rest of the info row starts clipping instead. */
const MIN_NAME_WIDTH = 4;

/**
 * The PRD name to show in the info row so the row fits on its own in `width` columns
 * (the stacked layout). Long names get an ellipsis; the iteration/cost text is kept intact.
 * Unknown width or a row that already fits → the full name. Pure.
 */
export function fitStatusName(
  active: AgentSummary | undefined,
  totalCostUsd: number,
  runningCount: number,
  width?: number,
): string | undefined {
  if (!active || width === undefined) return active?.name;
  const full = statusInfoText(active, totalCostUsd, runningCount);
  const available = width - PADDING;
  if (full.length <= available) return active.name;
  const rest = full.length - active.name.length;
  return truncateText(active.name, Math.max(MIN_NAME_WIDTH, available - rest));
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
  // Single-row mode means everything fits already; stacked mode gives the info row the full width.
  const name = layout.stacked ? fitStatusName(active, totalCostUsd, runningCount, width) : active?.name;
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
        {formatProgress(active, name)}
        <span fg="#888888">{` | ${formatCost(totalCostUsd)}`}</span>
        {runningCount > 0 && <span fg="#888888">{` | ${runningCount} running`}</span>}
      </text>
      <text wrapMode="none" attributes={TextAttributes.DIM}>
        {layout.hints}
      </text>
    </box>
  );
}
