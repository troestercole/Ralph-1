import { afterEach, describe, expect, test } from "bun:test";
import { act } from "react";
import { testRender } from "@opentui/react/test-utils";
import { EmptyState, emptyStateContext } from "./EmptyState.tsx";

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
});

describe("EmptyState", () => {
  test("emptyStateContext", () => {
    expect(emptyStateContext("prd/backlog", false)).toBe("PRDs from prd/backlog");
    expect(emptyStateContext("x", true)).toBe("PRDs from x · yolobox sandbox");
    expect(emptyStateContext("x", false, "worktree")).toBe("PRDs from x · worktree workspaces");
  });

  test("renders the hint centered horizontally and vertically", async () => {
    const width = 60;
    const height = 11;
    const setup = await testRender(<EmptyState prdDir="prd/backlog" useYolobox={false} />, { width, height });
    cleanup = () => act(() => setup.renderer.destroy());
    await setup.renderOnce();
    const lines = setup.captureCharFrame().split("\n");
    const row = lines.findIndex((l) => l.includes("No agents running."));
    expect(row).toBeGreaterThan(0);
    expect(row).toBeLessThan(height / 2);
    expect(lines[row + 1]).toContain("Press c to spawn a new agent.");
    expect(lines[row + 3]).toContain("PRDs from prd/backlog");
    // Roughly centered: left padding ≈ right padding.
    const line = lines[row]!;
    const left = line.indexOf("No agents");
    const right = width - (left + "No agents running.".length);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
  });
});
