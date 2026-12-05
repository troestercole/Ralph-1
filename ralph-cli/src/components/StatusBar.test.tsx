import { afterEach, describe, expect, test } from "bun:test";
import { act } from "react";
import { testRender } from "@opentui/react/test-utils";
import {
  KEY_HINTS,
  SHORT_KEY_HINTS,
  StatusBar,
  formatCost,
  fitStatusName,
  formatProgress,
  statusBarLayout,
  truncateText,
  statusInfoText,
} from "./StatusBar.tsx";
import type { AgentSummary } from "../lib/agentManager.ts";

const summary = (over: Partial<AgentSummary> = {}): AgentSummary =>
  ({
    id: "agent-1",
    name: "snackbar-webshop",
    status: "running",
    iteration: 3,
    maxIterations: 30,
    costUsd: 0.42,
    runner: {} as AgentSummary["runner"],
    ...over,
  }) as AgentSummary;

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
});

async function frame(el: React.ReactNode, width = 100, height = 1) {
  const setup = await testRender(el, { width, height });
  cleanup = () => act(() => setup.renderer.destroy());
  await setup.renderOnce();
  return setup.captureCharFrame();
}

describe("StatusBar helpers", () => {
  test("formatCost rounds to cents", () => {
    expect(formatCost(0)).toBe("$0.00");
    expect(formatCost(1.234)).toBe("$1.23");
  });

  test("formatProgress", () => {
    expect(formatProgress(undefined)).toBe("No agent selected");
    expect(formatProgress(summary())).toBe("snackbar-webshop — Iter 3/30");
  });

  test("statusInfoText", () => {
    expect(statusInfoText(summary(), 1.5, 2)).toBe("● snackbar-webshop — Iter 3/30 | $1.50 | 2 running");
    expect(statusInfoText(undefined, 0, 0)).toBe("No agent selected | $0.00");
  });

  test("statusBarLayout picks single row, stacked, or stacked + short hints", () => {
    const info = "x".repeat(40);
    const fits = info.length + 2 + KEY_HINTS.length + 2;
    expect(statusBarLayout(info)).toEqual({ stacked: false, hints: KEY_HINTS, height: 1 });
    expect(statusBarLayout(info, fits)).toEqual({ stacked: false, hints: KEY_HINTS, height: 1 });
    expect(statusBarLayout(info, fits - 1)).toEqual({ stacked: true, hints: KEY_HINTS, height: 2 });
    expect(statusBarLayout(info, KEY_HINTS.length + 1)).toEqual({ stacked: true, hints: SHORT_KEY_HINTS, height: 2 });
  });
});

describe("StatusBar name truncation", () => {
  test("truncateText adds an ellipsis only when cutting", () => {
    expect(truncateText("abcdef", 6)).toBe("abcdef");
    expect(truncateText("abcdef", 4)).toBe("abc…");
    expect(truncateText("abcdef", 1)).toBe("…");
    expect(truncateText("abcdef", 0)).toBe("");
  });

  test("fitStatusName keeps the full name when it fits or width is unknown", () => {
    const a = summary();
    expect(fitStatusName(a, 1.5, 2)).toBe("snackbar-webshop");
    expect(fitStatusName(a, 1.5, 2, 200)).toBe("snackbar-webshop");
    expect(fitStatusName(undefined, 0, 0, 10)).toBeUndefined();
  });

  test("fitStatusName shrinks the name so the info row fits exactly", () => {
    const a = summary({ name: "a-really-long-prd-directory-name-that-goes-on" });
    const width = 50;
    const name = fitStatusName(a, 1.5, 2, width)!;
    expect(name.endsWith("…")).toBe(true);
    expect(statusInfoText(a, 1.5, 2, name).length).toBe(width - 2);
  });

  test("fitStatusName never goes below 4 columns", () => {
    const name = fitStatusName(summary({ name: "a-really-long-prd-name" }), 1.5, 2, 20)!;
    expect(name).toBe("a-r…");
  });
});

describe("StatusBar", () => {
  test("shows progress, status icon, cost, running count and hints", async () => {
    const out = await frame(<StatusBar active={summary()} totalCostUsd={1.5} runningCount={2} />);
    expect(out).toContain("● snackbar-webshop — Iter 3/30 | $1.50 | 2 running");
    expect(out).toContain(KEY_HINTS);
  });

  test("empty state omits running count", async () => {
    const out = await frame(<StatusBar active={undefined} totalCostUsd={0} runningCount={0} />);
    expect(out).toContain("No agent selected | $0.00");
    expect(out).not.toContain("running");
    expect(out).toContain(KEY_HINTS);
  });

  test("finished agent shows its status icon", async () => {
    const out = await frame(<StatusBar active={summary({ status: "complete" })} totalCostUsd={0.42} runningCount={0} />);
    expect(out).toContain("✓ snackbar-webshop");
  });

  test("narrow terminal stacks info above hints", async () => {
    const out = await frame(<StatusBar active={summary()} totalCostUsd={1.5} runningCount={2} width={60} />, 60, 2);
    const rows = out.split("\n");
    expect(rows[0]).toContain("● snackbar-webshop — Iter 3/30 | $1.50 | 2 running");
    expect(rows[1]).toContain(KEY_HINTS);
  });

  test("very narrow terminal uses short hints", async () => {
    const out = await frame(<StatusBar active={summary()} totalCostUsd={0} runningCount={0} width={32} />, 32, 2);
    expect(out.split("\n")[1]).toContain(SHORT_KEY_HINTS);
  });

  test("narrow terminal truncates a long PRD name but keeps iteration and cost", async () => {
    const a = summary({ name: "a-really-long-prd-directory-name-that-goes-on" });
    const out = await frame(<StatusBar active={a} totalCostUsd={1.5} runningCount={2} width={50} />, 50, 2);
    const row = out.split("\n")[0]!;
    expect(row).toContain("● a-really-long… — Iter");
    expect(row).toContain("— Iter 3/30 | $1.50 | 2 running");
    expect(row).not.toContain("goes-on");
  });
});
