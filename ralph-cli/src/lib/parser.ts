import type { LogEntry } from "../types";

/** Max characters of a thinking block shown in the preview. */
export const THINKING_PREVIEW_CHARS = 200;
/** Lines of tool stdout shown in the preview. */
export const TOOL_RESULT_PREVIEW_LINES = 5;
/** Lines of tool error output shown. */
export const TOOL_ERROR_PREVIEW_LINES = 3;

export const COMPLETE_SIGNAL = "<promise>COMPLETE</promise>";

/** Loosely-typed stream-json message from `claude --output-format stream-json`. */
export type StreamMessage = { type?: string; [key: string]: any };

/**
 * Line-buffered JSON parser for a stdout stream. Feed it raw chunks with `push`;
 * it returns every complete JSON message. Call `flush` when the stream closes to
 * parse a trailing line without a newline. Non-JSON lines are skipped.
 */
export class StreamJsonParser {
  private buffer = "";

  push(chunk: string | Uint8Array): StreamMessage[] {
    this.buffer += typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true });
    const lines = this.buffer.split("\n");
    this.buffer = lines.pop() ?? "";
    return parseLines(lines);
  }

  flush(): StreamMessage[] {
    const rest = this.buffer;
    this.buffer = "";
    return parseLines([rest]);
  }
}

const decoder = new TextDecoder();

function parseLines(lines: string[]): StreamMessage[] {
  const out: StreamMessage[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const msg = JSON.parse(line);
      if (msg && typeof msg === "object" && !Array.isArray(msg)) out.push(msg);
    } catch {
      // not valid JSON, skip
    }
  }
  return out;
}

/** Convert a stream-json message into zero or more display log entries. */
export function messageToEntries(msg: StreamMessage): LogEntry[] {
  switch (msg.type) {
    case "system":
      if (msg.subtype === "init") {
        return [
          {
            kind: "init",
            sessionId: String(msg.session_id ?? ""),
            model: String(msg.model ?? ""),
            toolCount: Array.isArray(msg.tools) ? msg.tools.length : 0,
          },
        ];
      }
      return [];
    case "assistant":
      return assistantEntries(msg);
    case "user":
      return userEntries(msg);
    case "result":
      return [
        {
          kind: "result",
          turns: numberOrNull(msg.num_turns),
          durationMs: numberOrNull(msg.duration_ms),
          costUsd: numberOrNull(msg.total_cost_usd),
          isError: msg.is_error === true,
          text: typeof msg.result === "string" ? msg.result : "",
        },
      ];
    default:
      return [];
  }
}

/**
 * True if a final `result` message carries `<promise>COMPLETE</promise>` on a line by itself.
 * Assistant messages and inline mentions (e.g. "added a check for the <promise>COMPLETE</promise>
 * signal") don't count, so an agent quoting its instructions can't end the run. Callers should
 * still confirm with `countOpenTasks` before stopping: project.md is the source of truth.
 */
export function hasCompleteSignal(msg: StreamMessage): boolean {
  if (msg.type !== "result" || typeof msg.result !== "string") return false;
  return msg.result.split("\n").some((line) => line.trim() === COMPLETE_SIGNAL);
}

function assistantEntries(msg: StreamMessage): LogEntry[] {
  const out: LogEntry[] = [];
  for (const block of contentBlocks(msg)) {
    switch (block?.type) {
      case "thinking": {
        const full = typeof block.thinking === "string" ? block.thinking : "";
        const text = full.replace(/\n/g, " ").slice(0, THINKING_PREVIEW_CHARS);
        if (text) out.push({ kind: "thinking", text, truncated: full.length > THINKING_PREVIEW_CHARS });
        break;
      }
      case "text":
        if (typeof block.text === "string" && block.text) out.push({ kind: "text", text: block.text });
        break;
      case "tool_use":
        out.push({ kind: "tool", name: String(block.name ?? "?"), detail: toolDetail(block.name, block.input) });
        break;
    }
  }
  return out;
}

/** Pick the most relevant input field to show next to a tool call. */
export function toolDetail(name: unknown, input: unknown): string {
  const i = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const field = (key: string) => (typeof i[key] === "string" ? (i[key] as string) : "");
  switch (name) {
    case "Read":
    case "Write":
    case "Edit":
    case "NotebookEdit":
      return field("file_path") || field("notebook_path");
    case "Bash":
      return field("command");
    case "Glob":
    case "Grep":
      return field("pattern");
    case "WebFetch":
      return field("url");
    case "WebSearch":
      return field("query");
    case "Task":
    case "Agent":
      return field("description");
    default:
      return (JSON.stringify(i) ?? "").slice(0, 120);
  }
}

function userEntries(msg: StreamMessage): LogEntry[] {
  const out: LogEntry[] = [];
  for (const block of contentBlocks(msg)) {
    if (block?.type !== "tool_result") continue;
    const result = msg.tool_use_result;
    const hasStreams = result && typeof result === "object" && ("stdout" in result || "stderr" in result);
    const stdout = hasStreams ? String(result.stdout ?? "") : toolResultText(block.content);
    const stderr = hasStreams ? String(result.stderr ?? "") : "";

    if (block.is_error) {
      const text = (stderr || stdout).split("\n").slice(0, TOOL_ERROR_PREVIEW_LINES).join("\n");
      out.push({ kind: "tool-error", text });
    } else if (stdout) {
      const lines = stdout.replace(/\n+$/, "").split("\n");
      out.push({
        kind: "tool-result",
        lines: lines.slice(0, TOOL_RESULT_PREVIEW_LINES),
        moreLines: Math.max(0, lines.length - TOOL_RESULT_PREVIEW_LINES),
      });
    }
  }
  return out;
}

/** tool_result content is either a string or an array of `{ type: "text", text }` blocks. */
function toolResultText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((c) => c?.type === "text" && typeof c.text === "string")
      .map((c) => c.text)
      .join("\n");
  }
  return "";
}

function contentBlocks(msg: StreamMessage): any[] {
  const content = msg.message?.content;
  return Array.isArray(content) ? content : [];
}

function numberOrNull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Format a result entry like ralph.js: "Done: 12 turns, 34.5s, $0.4200". */
export function formatResultSummary(entry: Extract<LogEntry, { kind: "result" }>): string {
  const turns = entry.turns ?? "?";
  const secs = entry.durationMs != null ? (entry.durationMs / 1000).toFixed(1) : "?";
  const cost = entry.costUsd != null ? entry.costUsd.toFixed(4) : "?";
  return `Done: ${turns} turns, ${secs}s, $${cost}`;
}
