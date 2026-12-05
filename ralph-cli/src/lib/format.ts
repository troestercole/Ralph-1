import type { LogEntry } from "../types.ts";
import { formatResultSummary } from "./parser.ts";

/**
 * Plain-text rendering of a log entry, one string per terminal line.
 * Mirrors the ralph.js console output. Used by AgentPanel and (styled) by LogEntry.
 */
export function formatLogEntry(entry: LogEntry): string[] {
  switch (entry.kind) {
    case "init":
      return [`Session ${entry.sessionId} · ${entry.model} · ${entry.toolCount} tools`];
    case "thinking":
      return [`[thinking] ${oneLine(entry.text)}${entry.truncated ? "…" : ""}`];
    case "text":
      return entry.text.split("\n").map((l, i) => (i === 0 ? `Claude: ${l}` : `        ${l}`));
    case "tool":
      return [`tool ${entry.name}${entry.detail ? ` ${entry.detail}` : ""}`];
    case "tool-result": {
      const lines = entry.lines.map((l) => `  ${l}`);
      if (entry.moreLines > 0) lines.push(`  … (${entry.moreLines} more lines)`);
      return lines;
    }
    case "tool-error":
      return entry.text.split("\n").map((l) => `  ${l}`);
    case "result":
      return [formatResultSummary(entry)];
    case "info":
    case "error":
      return entry.text.split("\n");
  }
}

function oneLine(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}
