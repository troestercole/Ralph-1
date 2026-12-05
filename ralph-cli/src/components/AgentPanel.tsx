import { TextAttributes } from "@opentui/core";
import { useAgent } from "../hooks/useAgent.ts";
import type { AgentRunner } from "../lib/agent.ts";
import { formatLogEntry } from "../lib/format.ts";
import { STATUS_COLOR, STATUS_LABEL } from "../lib/status.ts";
import type { LogEntry } from "../types.ts";

/** Streaming output for one agent: a header line plus a sticky-bottom scrollbox of parsed log entries. */
export function AgentPanel({ runner }: { runner: AgentRunner }) {
  const agent = useAgent(runner);
  return (
    <box flexGrow={1} flexDirection="column">
      <box height={1} flexDirection="row" paddingLeft={1}>
        <text attributes={TextAttributes.BOLD}>{agent.prd.name}</text>
        <text fg={STATUS_COLOR[agent.status]}>{` ${STATUS_LABEL[agent.status]}`}</text>
        {agent.reason ? <text attributes={TextAttributes.DIM}>{` — ${agent.reason}`}</text> : null}
      </box>
      <scrollbox flexGrow={1} stickyScroll stickyStart="bottom" paddingLeft={1}>
        {agent.logs.map((entry, i) => (
          <LogLines key={i} entry={entry} />
        ))}
      </scrollbox>
    </box>
  );
}

/** Minimal per-kind styling; LogEntry.tsx provides the full styled rendering. */
function LogLines({ entry }: { entry: LogEntry }) {
  const { fg, attributes } = entryStyle(entry);
  return (
    <box flexDirection="column">
      {formatLogEntry(entry).map((line, i) => (
        <text key={i} fg={fg} attributes={attributes}>
          {line}
        </text>
      ))}
    </box>
  );
}

function entryStyle(entry: LogEntry): { fg?: string; attributes: number } {
  switch (entry.kind) {
    case "thinking":
    case "tool-result":
      return { attributes: TextAttributes.DIM };
    case "error":
    case "tool-error":
      return { fg: "#ef4444", attributes: TextAttributes.NONE };
    case "result":
      return { fg: entry.isError ? "#ef4444" : "#22c55e", attributes: TextAttributes.NONE };
    case "tool":
      return { fg: "#eab308", attributes: TextAttributes.NONE };
    case "init":
    case "info":
      return { fg: "#888888", attributes: TextAttributes.NONE };
    case "text":
      return { attributes: TextAttributes.NONE };
  }
}
