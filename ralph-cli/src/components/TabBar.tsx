import type { TabSelectOption, TabSelectRenderable } from "@opentui/core";
import { useEffect, useMemo, useRef } from "react";
import type { AgentSummary } from "../lib/agentManager.ts";
import { STATUS_ICON } from "../lib/status.ts";
import "./StatusTabSelect.ts";
import { COLORS } from "../lib/theme.ts";

export const MIN_TAB_WIDTH = 10;
export const MAX_TAB_WIDTH = 32;

/**
 * Tab label: status icon then PRD name, e.g. "● snackbar". The icon comes first so it survives
 * truncation of long names, and StatusTabSelect recolors it per status.
 */
export function tabLabel(agent: Pick<AgentSummary, "name" | "status">): string {
  return `${STATUS_ICON[agent.status]} ${agent.name}`;
}

/**
 * Width per tab: fits the longest label (plus 1 col padding each side), clamped to
 * [MIN_TAB_WIDTH, MAX_TAB_WIDTH]. When `width` is given, shrink so all tabs fit if possible;
 * otherwise <tab-select> scrolls and shows ‹ › arrows. Labels that don't fit get an ellipsis.
 */
export function computeTabWidth(labels: string[], width?: number): number {
  const longest = labels.reduce((m, l) => Math.max(m, l.length), 0);
  let w = Math.min(MAX_TAB_WIDTH, Math.max(MIN_TAB_WIDTH, longest + 2));
  if (width && labels.length > 0) w = Math.max(MIN_TAB_WIDTH, Math.min(w, Math.floor(width / labels.length)));
  return w;
}

export function tabOptions(agents: AgentSummary[]): TabSelectOption[] {
  return agents.map((a) => ({ name: tabLabel(a), description: a.status, value: a.id }));
}

export interface TabBarProps {
  agents: AgentSummary[];
  activeIndex: number;
  /** Called when the user moves to another tab (←/→ or [/] while the bar is focused). */
  onChange: (index: number) => void;
  /** Whether the bar owns keyboard focus (false while the spawn modal is open). */
  focused?: boolean;
  /** Available width in columns, used to size tabs. */
  width?: number;
}

/** Horizontal tab bar on top of the screen, backed by <status-tab-select> (OpenTUI's <tab-select> with colored status icons). */
export function TabBar({ agents, activeIndex, onChange, focused = true, width }: TabBarProps) {
  const ref = useRef<TabSelectRenderable>(null);
  const options = useMemo(() => tabOptions(agents), [agents]);
  const tabWidth = computeTabWidth(
    options.map((o) => o.name),
    width,
  );

  // Keep the renderable's selection in sync with the manager (spawn/close/programmatic switches).
  useEffect(() => {
    const tabs = ref.current;
    if (tabs && activeIndex >= 0 && tabs.getSelectedIndex() !== activeIndex) tabs.setSelectedIndex(activeIndex);
  }, [activeIndex, options]);

  if (agents.length === 0) {
    return (
      <box height={2} paddingLeft={1}>
        <text fg={COLORS.muted}>Ralph — no agents</text>
      </box>
    );
  }

  return (
    <status-tab-select
      ref={ref}
      options={options}
      tabWidth={tabWidth}
      showDescription={false}
      showUnderline
      showScrollArrows
      focused={focused}
      textColor={COLORS.muted}
      focusedTextColor={COLORS.muted}
      backgroundColor={COLORS.background}
      focusedBackgroundColor={COLORS.background}
      selectedBackgroundColor={COLORS.selection}
      selectedTextColor={COLORS.text}
      selectedDescriptionColor={COLORS.muted}
      onChange={(index: number) => {
        if (index !== activeIndex) onChange(index);
      }}
    />
  );
}
