import { afterEach, describe, expect, test } from "bun:test";
import { act } from "react";
import { testRender } from "@opentui/react/test-utils";
import { KEY_HINTS, StatusBar, formatCost, formatProgress } from "./StatusBar.tsx";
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

async function frame(el: React.ReactNode, width = 100) {
  const setup = await testRender(el, { width, height: 1 });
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
});
