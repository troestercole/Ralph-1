import { TextAttributes } from "@opentui/core";
import { useAgent } from "../hooks/useAgent.ts";
import type { AgentRunner } from "../lib/agent.ts";
import { STATUS_COLOR, STATUS_LABEL } from "../lib/status.ts";
import { LogEntry } from "./LogEntry.tsx";
import { COLORS } from "../lib/theme.ts";

/** Streaming output for one agent: a header line plus a sticky-bottom scrollbox of parsed log entries. */
export function AgentPanel({ runner }: { runner: AgentRunner }) {
  const agent = useAgent(runner);
  return (
    <box flexGrow={1} flexDirection="column">
      <box height={1} flexDirection="row" paddingLeft={1}>
        <text fg={COLORS.text} attributes={TextAttributes.BOLD}>{agent.prd.name}</text>
        <text fg={STATUS_COLOR[agent.status]}>{` ${STATUS_LABEL[agent.status]}`}</text>
        {agent.reason ? <text fg={COLORS.muted}>{` — ${agent.reason}`}</text> : null}
      </box>
      <scrollbox flexGrow={1} stickyScroll stickyStart="bottom" paddingLeft={1}>
        {agent.logs.map((entry, i) => (
          <LogEntry key={i} entry={entry} />
        ))}
      </scrollbox>
    </box>
  );
}
