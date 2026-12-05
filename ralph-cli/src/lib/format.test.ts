import { describe, expect, test } from "bun:test";
import { formatLogEntry } from "./format.ts";

describe("formatLogEntry", () => {
  test("formats each kind", () => {
    expect(formatLogEntry({ kind: "init", sessionId: "s1", model: "opus", toolCount: 12 })).toEqual([
      "Session s1 · opus · 12 tools",
    ]);
    expect(formatLogEntry({ kind: "thinking", text: "a\n b", truncated: true })).toEqual(["[thinking] a b…"]);
    expect(formatLogEntry({ kind: "text", text: "hi\nthere" })).toEqual(["Claude: hi", "        there"]);
    expect(formatLogEntry({ kind: "tool", name: "Read", detail: "a.md" })).toEqual(["tool Read a.md"]);
    expect(formatLogEntry({ kind: "tool", name: "Glob", detail: "" })).toEqual(["tool Glob"]);
    expect(formatLogEntry({ kind: "tool-result", lines: ["1", "2"], moreLines: 3 })).toEqual([
      "  1",
      "  2",
      "  … (3 more lines)",
    ]);
    expect(formatLogEntry({ kind: "tool-error", text: "boom" })).toEqual(["  boom"]);
    expect(
      formatLogEntry({ kind: "result", turns: 4, durationMs: 1500, costUsd: 0.1234, isError: false, text: "" }),
    ).toEqual(["Done: 4 turns, 1.5s, $0.1234"]);
    expect(formatLogEntry({ kind: "error", text: "x\ny" })).toEqual(["x", "y"]);
  });
});
