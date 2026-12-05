import { afterEach, describe, expect, mock, test } from "bun:test";
import { act } from "react";
import { testRender } from "@opentui/react/test-utils";
import { SpawnModal, prdOptions } from "./SpawnModal.tsx";
import type { Prd } from "../types.ts";

const mkPrd = (name: string): Prd => ({
  name,
  dir: `/p/${name}`,
  projectFile: `/p/${name}/project.md`,
  progressFile: `/p/${name}/progress.md`,
});
const prds = [mkPrd("alpha"), mkPrd("beta"), mkPrd("gamma")];

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
});

async function setup(list: Prd[], running: Set<string> = new Set()) {
  const onSpawn = mock((_p: Prd) => {});
  const onClose = mock(() => {});
  const s = await testRender(
    <SpawnModal prdDir="prd/backlog" runningDirs={running} discover={() => list} onSpawn={onSpawn} onClose={onClose} />,
    { width: 80, height: 20 },
  );
  cleanup = () => act(() => s.renderer.destroy());
  await s.renderOnce();
  return { ...s, onSpawn, onClose };
}

async function press(s: Awaited<ReturnType<typeof setup>>, fn: () => void, waitMs = 10) {
  await act(async () => {
    fn();
    await Bun.sleep(waitMs);
  });
  await s.renderOnce();
}

describe("prdOptions", () => {
  test("marks running PRDs and carries the Prd as value", () => {
    const opts = prdOptions(prds, new Set(["/p/beta"]));
    expect(opts.map((o) => o.name)).toEqual(["alpha", "beta (running)", "gamma"]);
    expect(opts[1]!.value).toBe(prds[1]);
  });
});

describe("SpawnModal", () => {
  test("lists PRDs, marks running ones", async () => {
    const s = await setup(prds, new Set(["/p/gamma"]));
    const frame = s.captureCharFrame();
    expect(frame).toContain("Spawn agent");
    expect(frame).toContain("alpha");
    expect(frame).toContain("beta");
    expect(frame).toContain("gamma (running)");
    expect(frame).toContain("Enter spawn");
  });

  test("j/Down move selection and Enter spawns the selected PRD", async () => {
    const s = await setup(prds);
    await press(s, () => s.mockInput.pressKey("j"));
    await press(s, () => s.mockInput.pressArrow("down"));
    await press(s, () => s.mockInput.pressEnter());
    expect(s.onSpawn).toHaveBeenCalledTimes(1);
    expect(s.onSpawn.mock.calls[0]![0]).toBe(prds[2]!);
    expect(s.onClose).not.toHaveBeenCalled();
  });

  test("Escape closes without spawning", async () => {
    const s = await setup(prds);
    await press(s, () => s.mockInput.pressEscape(), 100);
    expect(s.onClose).toHaveBeenCalledTimes(1);
    expect(s.onSpawn).not.toHaveBeenCalled();
  });

  test("empty state shows a message and Enter closes", async () => {
    const s = await setup([]);
    expect(s.captureCharFrame()).toContain("No eligible PRDs found in prd/backlog");
    await press(s, () => s.mockInput.pressEnter());
    expect(s.onClose).toHaveBeenCalledTimes(1);
    expect(s.onSpawn).not.toHaveBeenCalled();
  });
});
