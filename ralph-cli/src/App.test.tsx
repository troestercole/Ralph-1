import { afterEach, describe, expect, test } from "bun:test";
import { act } from "react";
import { testRender } from "@opentui/react/test-utils";
import { AppLayout } from "./App.tsx";
import { AgentRunner, type Spawner } from "./lib/agent.ts";
import { AgentManager } from "./lib/agentManager.ts";
import type { ProcessExit } from "./lib/process.ts";
import type { Prd } from "./types.ts";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const mkPrd = (name: string): Prd => ({
  name,
  dir: `/p/${name}`,
  projectFile: `/p/${name}/project.md`,
  progressFile: `/p/${name}/progress.md`,
});

/** Processes that run until killed. */
const hangingSpawn: Spawner = () => {
  let resolve!: (e: ProcessExit) => void;
  const done = new Promise<ProcessExit>((r) => (resolve = r));
  return {
    pid: 1,
    done,
    kill: async () => {
      const exit: ProcessExit = { code: null, signal: "SIGTERM", killed: true, result: null };
      resolve(exit);
      return exit;
    },
  };
};

function mkManager() {
  return new AgentManager({
    maxIterations: 30,
    cwd: "/p",
    createRunner: (o) => new AgentRunner({ ...o, spawn: hangingSpawn, countOpenTasks: () => 1 }),
  });
}

let cleanup: (() => Promise<void>) | undefined;
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
});

async function render(manager: AgentManager) {
  const setup = await testRender(
    <AppLayout manager={manager} state={manager.getState()} prdDir="prd/backlog" useYolobox={false} />,
    { width: 80, height: 12 },
  );
  cleanup = async () => {
    act(() => setup.renderer.destroy());
    await manager.stopAll();
  };
  await setup.renderOnce();
  return setup.captureCharFrame();
}

describe("AppLayout", () => {
  test("empty state shows hint and status bar", async () => {
    const frame = await render(mkManager());
    expect(frame).toContain("No agents running.");
    expect(frame).toContain("Press c to spawn a new agent.");
    expect(frame).toContain("No agent selected");
    expect(frame).toContain("$0.00");
    expect(frame).toContain("c new | x close | [/] tabs | q quit");
  });

  test("renders tabs, active agent logs and iteration progress", async () => {
    const manager = mkManager();
    manager.spawnAgent(mkPrd("snackbar"));
    manager.spawnAgent(mkPrd("cart-upsell"));
    await Bun.sleep(0);
    const frame = await render(manager);
    expect(frame).toContain("[snackbar ●]");
    expect(frame).toContain("[cart-upsell ●]");
    expect(frame).toContain("cart-upsell — Iter 1/30");
    expect(frame).toContain("Iteration 1");
    expect(frame).not.toContain("No agents running.");
  });

  test("open spawn modal lists PRDs; Enter spawns a tab and closes it", async () => {
    const root = mkdtempSync(join(tmpdir(), "ralph-app-"));
    mkdirSync(join(root, "snackbar"));
    writeFileSync(join(root, "snackbar", "project.md"), "# x\n");
    const manager = mkManager();
    let closed = 0;
    const setup = await testRender(
      <AppLayout
        manager={manager}
        state={manager.getState()}
        prdDir={root}
        useYolobox={false}
        modalOpen
        onCloseModal={() => closed++}
      />,
      { width: 80, height: 16 },
    );
    cleanup = async () => {
      act(() => setup.renderer.destroy());
      await manager.stopAll();
      rmSync(root, { recursive: true, force: true });
    };
    await setup.renderOnce();
    expect(setup.captureCharFrame()).toContain("Spawn agent");
    expect(setup.captureCharFrame()).toContain("snackbar");
    await act(async () => {
      setup.mockInput.pressEnter();
      await Bun.sleep(10);
    });
    expect(manager.getState().agents.map((a) => a.name)).toEqual(["snackbar"]);
    expect(closed).toBe(1);
  });
});
