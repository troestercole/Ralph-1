import { afterEach, describe, expect, test } from "bun:test";
import { act } from "react";
import { TextAttributes } from "@opentui/core";
import { testRender } from "@opentui/react/test-utils";
import { LOG_COLORS, LogEntry, styleLogEntry } from "./LogEntry.tsx";
import { formatLogEntry } from "../lib/format.ts";
import type { LogEntry as LogEntryData } from "../types.ts";

const samples: LogEntryData[] = [
  { kind: "init", sessionId: "s1", model: "opus", toolCount: 3 },
  { kind: "thinking", text: "hmm", truncated: true },
  { kind: "text", text: "hello\nworld" },
  { kind: "tool", name: "Read", detail: "a.md" },
  { kind: "tool", name: "Glob", detail: "" },
  { kind: "tool-result", lines: ["1", "2"], moreLines: 4 },
  { kind: "tool-error", text: "boom" },
  { kind: "result", turns: 2, durationMs: 1000, costUsd: 0.5, isError: false, text: "" },
  { kind: "info", text: "Iteration 1" },
  { kind: "error", text: "stderr" },
];

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
});

describe("styleLogEntry", () => {
  test("segments join back to the plain-text format", () => {
    for (const entry of samples) {
      expect(styleLogEntry(entry).map((line) => line.map((s) => s.text).join(""))).toEqual(formatLogEntry(entry));
    }
  });

  test("text gets a cyan Claude: prefix and white body", () => {
    const [first, second] = styleLogEntry({ kind: "text", text: "hi\nthere" });
    expect(first![0]).toMatchObject({ text: "Claude:", fg: LOG_COLORS.claude });
    expect(first![1]).toMatchObject({ text: " hi", fg: LOG_COLORS.text });
    expect(second![0]!.fg).toBe(LOG_COLORS.text);
  });

  test("tool gets a yellow label, bold name, dim detail", () => {
    const [line] = styleLogEntry({ kind: "tool", name: "Bash", detail: "ls" });
    expect(line).toEqual([
      { text: "tool", fg: LOG_COLORS.tool },
      { text: " " },
      { text: "Bash", attributes: TextAttributes.BOLD },
      { text: " ls", attributes: TextAttributes.DIM },
    ]);
  });

  test("errors are red, thinking is dim, result color follows isError", () => {
    expect(styleLogEntry({ kind: "tool-error", text: "x" })[0]![0]!.fg).toBe(LOG_COLORS.error);
    expect(styleLogEntry({ kind: "error", text: "x" })[0]![0]!.fg).toBe(LOG_COLORS.error);
    expect(styleLogEntry({ kind: "thinking", text: "x", truncated: false })[0]![0]!.attributes).toBe(TextAttributes.DIM);
    const res = { kind: "result", turns: 1, durationMs: 1, costUsd: 0, text: "" } as const;
    expect(styleLogEntry({ ...res, isError: false })[0]![0]!.fg).toBe(LOG_COLORS.success);
    expect(styleLogEntry({ ...res, isError: true })[0]![0]!.fg).toBe(LOG_COLORS.error);
  });
});

describe("LogEntry", () => {
  test("renders styled lines", async () => {
    const setup = await testRender(
      <box flexDirection="column">
        <LogEntry entry={{ kind: "text", text: "hi\nthere" }} />
        <LogEntry entry={{ kind: "tool", name: "Bash", detail: "npm install" }} />
      </box>,
      { width: 40, height: 5 },
    );
    cleanup = () => act(() => setup.renderer.destroy());
    await setup.renderOnce();
    const frame = setup.captureCharFrame();
    expect(frame).toContain("Claude: hi");
    expect(frame).toContain("        there");
    expect(frame).toContain("tool Bash npm install");
  });
});
