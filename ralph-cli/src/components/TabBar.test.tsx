import { afterEach, describe, expect, mock, test } from "bun:test";
import { act } from "react";
import { testRender } from "@opentui/react/test-utils";
import { MAX_TAB_WIDTH, MIN_TAB_WIDTH, TabBar, computeTabWidth, tabLabel, tabOptions } from "./TabBar.tsx";
import type { AgentSummary } from "../lib/agentManager.ts";

const summary = (id: string, name: string, status: AgentSummary["status"] = "running"): AgentSummary =>
  ({ id, name, status, iteration: 1, maxIterations: 30, costUsd: 0, runner: {} as AgentSummary["runner"] }) as AgentSummary;

const agents = [summary("a1", "snackbar"), summary("a2", "cart-upsell", "complete"), summary("a3", "broken", "error")];

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
});

async function setup(el: React.ReactNode, width = 80) {
  const s = await testRender(el, { width, height: 2 });
  cleanup = () => act(() => s.renderer.destroy());
  await s.renderOnce();
  return s;
}

describe("TabBar helpers", () => {
  test("tabLabel prefixes the status icon", () => {
    expect(tabLabel(agents[0]!)).toBe("● snackbar");
    expect(tabLabel(agents[1]!)).toBe("✓ cart-upsell");
    expect(tabLabel(agents[2]!)).toBe("✗ broken");
    expect(tabLabel(summary("x", "y", "stopped"))).toBe("■ y");
  });

  test("tabOptions carries agent id as value", () => {
    expect(tabOptions(agents).map((o) => o.value)).toEqual(["a1", "a2", "a3"]);
  });

  test("computeTabWidth fits longest label within bounds", () => {
    expect(computeTabWidth(["ab"])).toBe(MIN_TAB_WIDTH);
    expect(computeTabWidth(["✓ cart-upsell"])).toBe(15);
    expect(computeTabWidth(["x".repeat(100)])).toBe(MAX_TAB_WIDTH);
    expect(computeTabWidth(["x".repeat(30), "y".repeat(30)], 40)).toBe(20);
    expect(computeTabWidth(["x".repeat(30), "y".repeat(30)], 10)).toBe(MIN_TAB_WIDTH);
  });
});

describe("TabBar", () => {
  test("empty state", async () => {
    const s = await setup(<TabBar agents={[]} activeIndex={-1} onChange={() => {}} />);
    expect(s.captureCharFrame()).toContain("Ralph — no agents");
  });

  test("renders every tab with its status icon", async () => {
    const s = await setup(<TabBar agents={agents} activeIndex={0} onChange={() => {}} />);
    const frame = s.captureCharFrame();
    expect(frame).toContain("● snackbar");
    expect(frame).toContain("✓ cart-upsell");
    expect(frame).toContain("✗ broken");
  });

  test("status icons are colored per status; names keep the tab colors", async () => {
    const all = [...agents, summary("a4", "halted", "stopped")];
    const s = await setup(<TabBar agents={all} activeIndex={0} onChange={() => {}} />, 80);
    const spans = s.captureSpans().lines[0]!.spans;
    const fgOf = (text: string) => {
      const span = spans.find((sp) => sp.text.includes(text));
      expect(span).toBeDefined();
      return span!.fg.toInts().slice(0, 3);
    };
    expect(fgOf("●")).toEqual([0x22, 0xc5, 0x5e]);
    expect(fgOf("✓")).toEqual([0x22, 0xc5, 0x5e]);
    expect(fgOf("✗")).toEqual([0xef, 0x44, 0x44]);
    expect(fgOf("■")).toEqual([0xea, 0xb3, 0x08]);
    expect(fgOf("snackbar")).toEqual([0xff, 0xff, 0xff]);
    expect(fgOf("cart-upsell")).toEqual([0x88, 0x88, 0x88]);
  });

  test("icon survives truncation of long names", async () => {
    const long = [summary("l1", "a-very-long-prd-name-that-will-not-fit", "error")];
    const s = await setup(<TabBar agents={long} activeIndex={0} onChange={() => {}} width={14} />, 14);
    expect(s.captureCharFrame().split("\n")[0]).toMatch(/^ ✗ a-very/);
  });

  test("] / [ and arrows move between tabs via onChange", async () => {
    const onChange = mock((_i: number) => {});
    const s = await setup(<TabBar agents={agents} activeIndex={0} onChange={onChange} />);
    await act(async () => {
      s.mockInput.pressKey("]");
      await Bun.sleep(10);
    });
    expect(onChange).toHaveBeenLastCalledWith(1);
    await act(async () => {
      s.mockInput.pressArrow("right");
      await Bun.sleep(10);
    });
    expect(onChange).toHaveBeenLastCalledWith(2);
    await act(async () => {
      s.mockInput.pressKey("[");
      await Bun.sleep(10);
    });
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  test("selection follows the activeIndex prop", async () => {
    const onChange = mock((_i: number) => {});
    const s = await setup(<TabBar agents={agents} activeIndex={2} onChange={onChange} />);
    await act(async () => {
      s.mockInput.pressKey("[");
      await Bun.sleep(10);
    });
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  test("ignores keys when not focused", async () => {
    const onChange = mock((_i: number) => {});
    const s = await setup(<TabBar agents={agents} activeIndex={0} onChange={onChange} focused={false} />);
    await act(async () => {
      s.mockInput.pressKey("]");
      await Bun.sleep(10);
    });
    expect(onChange).not.toHaveBeenCalled();
  });
});
