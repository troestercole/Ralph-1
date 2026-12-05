import { TextAttributes } from "@opentui/core";
import { formatLogEntry } from "../lib/format.ts";
import type { LogEntry as LogEntryData } from "../types.ts";
import { COLORS } from "../lib/theme.ts";

/** Palette for log output (see PRD "Color Scheme"). */
export const LOG_COLORS = {
  claude: COLORS.accent,
  text: COLORS.text,
  tool: COLORS.warning,
  muted: COLORS.muted,
  error: COLORS.error,
  success: COLORS.success,
} as const;

/** A styled run of text within one terminal line. */
export interface Segment {
  text: string;
  fg?: string;
  attributes?: number;
}

/**
 * Pure: styled lines for a log entry. Joining each line's segment texts gives
 * exactly `formatLogEntry(entry)`, so the plain-text format stays the single source.
 */
export function styleLogEntry(entry: LogEntryData): Segment[][] {
  const lines = formatLogEntry(entry);
  const whole = (style: Omit<Segment, "text">) => lines.map((text) => [{ text, ...style }]);
  switch (entry.kind) {
    case "text": {
      const prefix = "Claude:";
      return lines.map((line, i) =>
        i === 0
          ? [
              { text: prefix, fg: LOG_COLORS.claude, attributes: TextAttributes.BOLD },
              { text: line.slice(prefix.length), fg: LOG_COLORS.text },
            ]
          : [{ text: line, fg: LOG_COLORS.text }],
      );
    }
    case "tool": {
      const segments: Segment[] = [
        { text: "tool", fg: LOG_COLORS.tool },
        { text: " " },
        { text: entry.name, attributes: TextAttributes.BOLD },
      ];
      if (entry.detail) segments.push({ text: ` ${entry.detail}`, attributes: TextAttributes.DIM });
      return [segments];
    }
    case "thinking":
      return whole({ fg: LOG_COLORS.muted, attributes: TextAttributes.DIM });
    case "tool-result":
      return whole({ attributes: TextAttributes.DIM });
    case "tool-error":
    case "error":
      return whole({ fg: LOG_COLORS.error });
    case "result":
      return whole({ fg: entry.isError ? LOG_COLORS.error : LOG_COLORS.success, attributes: TextAttributes.BOLD });
    case "init":
      return whole({ fg: LOG_COLORS.claude, attributes: TextAttributes.DIM });
    case "info":
      return whole({ fg: LOG_COLORS.muted });
  }
}

/** Renders one parsed stream-json log entry as one or more styled terminal lines. */
export function LogEntry({ entry }: { entry: LogEntryData }) {
  return (
    <box flexDirection="column">
      {styleLogEntry(entry).map((segments, i) => (
        <text key={i}>
          {segments.map((s, j) => (
            <span key={j} fg={s.fg} attributes={s.attributes}>
              {s.text}
            </span>
          ))}
        </text>
      ))}
    </box>
  );
}
