import { describe, expect, test } from "bun:test";
import {
  StreamJsonParser,
  formatResultSummary,
  hasCompleteSignal,
  messageToEntries,
  toolDetail,
} from "./parser";

describe("StreamJsonParser", () => {
  test("buffers partial lines across chunks and skips junk", () => {
    const p = new StreamJsonParser();
    expect(p.push('{"type":"sys')).toEqual([]);
    expect(p.push('tem"}\nnot json\n\n{"type":"user"}\n{"type":')).toEqual([
      { type: "system" },
      { type: "user" },
    ]);
    expect(p.push('"result"}')).toEqual([]);
    expect(p.flush()).toEqual([{ type: "result" }]);
    expect(p.flush()).toEqual([]);
  });

  test("decodes Uint8Array chunks split mid multi-byte character", () => {
    const p = new StreamJsonParser();
    const bytes = new TextEncoder().encode('{"t":"✓"}\n');
    expect(p.push(bytes.slice(0, 7))).toEqual([]);
    expect(p.push(bytes.slice(7))).toEqual([{ t: "✓" }]);
  });
});

describe("messageToEntries", () => {
  test("system init", () => {
    expect(
      messageToEntries({ type: "system", subtype: "init", session_id: "s1", model: "opus", tools: ["a", "b"] }),
    ).toEqual([{ kind: "init", sessionId: "s1", model: "opus", toolCount: 2 }]);
    expect(messageToEntries({ type: "system", subtype: "other" })).toEqual([]);
  });

  test("assistant thinking, text and tool_use", () => {
    const long = "x\n".repeat(150);
    const entries = messageToEntries({
      type: "assistant",
      message: {
        content: [
          { type: "thinking", thinking: long },
          { type: "text", text: "Hello" },
          { type: "tool_use", name: "Bash", input: { command: "ls -la" } },
        ],
      },
    });
    expect(entries[0]).toEqual({ kind: "thinking", text: "x ".repeat(100), truncated: true });
    expect(entries[1]).toEqual({ kind: "text", text: "Hello" });
    expect(entries[2]).toEqual({ kind: "tool", name: "Bash", detail: "ls -la" });
  });

  test("tool results: stdout preview, content fallback, errors", () => {
    const stdout = "1\n2\n3\n4\n5\n6\n7\n";
    expect(
      messageToEntries({
        type: "user",
        message: { content: [{ type: "tool_result" }] },
        tool_use_result: { stdout, stderr: "" },
      }),
    ).toEqual([{ kind: "tool-result", lines: ["1", "2", "3", "4", "5"], moreLines: 2 }]);

    expect(
      messageToEntries({
        type: "user",
        message: { content: [{ type: "tool_result", content: [{ type: "text", text: "a\nb" }] }] },
      }),
    ).toEqual([{ kind: "tool-result", lines: ["a", "b"], moreLines: 0 }]);

    expect(
      messageToEntries({
        type: "user",
        message: { content: [{ type: "tool_result", is_error: true }] },
        tool_use_result: { stdout: "", stderr: "e1\ne2\ne3\ne4" },
      }),
    ).toEqual([{ kind: "tool-error", text: "e1\ne2\ne3" }]);
  });

  test("result summary", () => {
    const [entry] = messageToEntries({
      type: "result",
      num_turns: 4,
      duration_ms: 12345,
      total_cost_usd: 0.42,
      result: "ok",
    });
    expect(entry).toEqual({ kind: "result", turns: 4, durationMs: 12345, costUsd: 0.42, isError: false, text: "ok" });
    expect(formatResultSummary(entry as any)).toBe("Done: 4 turns, 12.3s, $0.4200");
  });

  test("unknown types produce nothing", () => {
    expect(messageToEntries({ type: "stream_event" })).toEqual([]);
    expect(messageToEntries({})).toEqual([]);
  });
});

describe("helpers", () => {
  test("toolDetail falls back to truncated JSON", () => {
    expect(toolDetail("Read", { file_path: "/a.ts" })).toBe("/a.ts");
    expect(toolDetail("Custom", { a: 1 })).toBe('{"a":1}');
    expect(toolDetail("Custom", { a: "x".repeat(200) })).toHaveLength(120);
  });

  test("hasCompleteSignal only accepts the signal on its own line in a result", () => {
    expect(hasCompleteSignal({ type: "result", result: "All done.\n\n<promise>COMPLETE</promise>\n" })).toBe(true);
    expect(hasCompleteSignal({ type: "result", result: "  <promise>COMPLETE</promise>  " })).toBe(true);
    // Quoting the signal mid-sentence (the iteration-5 false positive) doesn't count.
    expect(
      hasCompleteSignal({ type: "result", result: "Includes a check for the `<promise>COMPLETE</promise>` signal" }),
    ).toBe(false);
    expect(
      hasCompleteSignal({
        type: "assistant",
        message: { content: [{ type: "text", text: "<promise>COMPLETE</promise>" }] },
      }),
    ).toBe(false);
    expect(hasCompleteSignal({ type: "result", result: "not yet" })).toBe(false);
  });
});
