import { describe, expect, test } from "bun:test";
import type { Prd } from "../types";
import { AgentRunner, type Spawner } from "./agent";
import { AgentManager } from "./agentManager";
import type { ProcessExit } from "./process";

const mkPrd = (name: string): Prd => ({
  name,
  dir: `/p/${name}`,
  projectFile: `/p/${name}/project.md`,
  progressFile: `/p/${name}/progress.md`,
});

/** Spawner whose processes run until killed, or until `finish()` is called. */
function controllableSpawner() {
  const finishers: ((cost: number) => void)[] = [];
  let kills = 0;
  const spawn: Spawner = () => {
    let resolve!: (e: ProcessExit) => void;
    const done = new Promise<ProcessExit>((r) => (resolve = r));
    finishers.push((cost) =>
      resolve({ code: 0, signal: null, killed: false, result: { type: "result", result: "ok", total_cost_usd: cost } }),
    );
    return {
      pid: 1,
      done,
      kill: async () => {
        kills++;
        const exit: ProcessExit = { code: null, signal: "SIGTERM", killed: true, result: null };
        resolve(exit);
        return exit;
      },
    };
  };
  return { spawn, finishers, kills: () => kills };
}

function setup(maxIterations = 1) {
  const sp = controllableSpawner();
  const manager = new AgentManager({
    maxIterations,
    cwd: "/p",
    createRunner: (o) => new AgentRunner({ ...o, spawn: sp.spawn, countOpenTasks: () => 1 }),
  });
  return { manager, ...sp };
}

describe("AgentManager", () => {
  test("spawnAgent adds a running tab and focuses it", () => {
    const { manager } = setup();
    let notified = 0;
    manager.subscribe(() => notified++);
    manager.spawnAgent(mkPrd("a"));
    const b = manager.spawnAgent(mkPrd("b"));
    const s = manager.getState();
    expect(s.agents.map((a) => a.name)).toEqual(["a", "b"]);
    expect(s.activeId).toBe(b.getState().id);
    expect(s.activeIndex).toBe(1);
    expect(s.runningCount).toBe(2);
    expect(new Set(s.agents.map((a) => a.id)).size).toBe(2);
    expect(notified).toBeGreaterThan(0);
  });

  test("same PRD can be spawned twice", () => {
    const { manager } = setup();
    manager.spawnAgent(mkPrd("a"));
    manager.spawnAgent(mkPrd("a"));
    expect(manager.getState().agents).toHaveLength(2);
  });

  test("tab cycling wraps around", () => {
    const { manager } = setup();
    for (const n of ["a", "b", "c"]) manager.spawnAgent(mkPrd(n));
    expect(manager.getState().activeIndex).toBe(2);
    manager.nextTab();
    expect(manager.getState().activeIndex).toBe(0);
    manager.prevTab();
    expect(manager.getState().activeIndex).toBe(2);
    manager.setActiveIndex(1);
    expect(manager.getState().activeIndex).toBe(1);
    manager.setActive("nope");
    expect(manager.getState().activeIndex).toBe(1);
  });

  test("removeAgent kills the process and moves focus to next, else previous", async () => {
    const { manager, kills } = setup();
    for (const n of ["a", "b", "c"]) manager.spawnAgent(mkPrd(n));
    manager.setActiveIndex(1);
    await manager.removeActive();
    expect(kills()).toBe(1);
    let s = manager.getState();
    expect(s.agents.map((a) => a.name)).toEqual(["a", "c"]);
    expect(s.agents[s.activeIndex]!.name).toBe("c");

    await manager.removeActive();
    s = manager.getState();
    expect(s.agents.map((a) => a.name)).toEqual(["a"]);
    expect(s.agents[s.activeIndex]!.name).toBe("a");

    await manager.removeActive();
    s = manager.getState();
    expect(s.agents).toEqual([]);
    expect(s.activeId).toBeNull();
    expect(s.activeIndex).toBe(-1);
    await manager.removeActive(); // no-op
  });

  test("removing an inactive tab keeps focus", async () => {
    const { manager } = setup();
    const a = manager.spawnAgent(mkPrd("a"));
    const b = manager.spawnAgent(mkPrd("b"));
    await manager.removeAgent(a.getState().id);
    expect(manager.getState().activeId).toBe(b.getState().id);
    expect(manager.getState().activeIndex).toBe(0);
  });

  test("tracks status and total cost from runners", async () => {
    const { manager, finishers } = setup(1);
    const a = manager.spawnAgent(mkPrd("a"));
    const b = manager.spawnAgent(mkPrd("b"));
    await Promise.resolve();
    finishers[0]!(0.25);
    finishers[1]!(0.5);
    await Promise.all([a.finished, b.finished]);
    const s = manager.getState();
    expect(s.totalCostUsd).toBeCloseTo(0.75);
    expect(s.runningCount).toBe(0);
    expect(s.agents.map((x) => x.status)).toEqual(["stopped", "stopped"]);
  });

  test("total cost keeps the spend of closed tabs", async () => {
    const { manager, finishers } = setup(1);
    const a = manager.spawnAgent(mkPrd("a"));
    const b = manager.spawnAgent(mkPrd("b"));
    await Promise.resolve();
    finishers[0]!(0.25);
    finishers[1]!(0.5);
    await Promise.all([a.finished, b.finished]);
    await manager.removeAgent(a.getState().id);
    expect(manager.getState().agents).toHaveLength(1);
    expect(manager.getState().totalCostUsd).toBeCloseTo(0.75);
    await manager.removeActive();
    expect(manager.getState().agents).toEqual([]);
    expect(manager.getState().totalCostUsd).toBeCloseTo(0.75);
  });

  test("does not re-render on log-only updates", async () => {
    const { manager, finishers } = setup(2);
    const a = manager.spawnAgent(mkPrd("a"));
    const before = manager.getState();
    let notified = 0;
    manager.subscribe(() => notified++);
    // Iteration 1 is already marked; a log-only update must not change the snapshot.
    (a as unknown as { log: (e: unknown) => void }).log({ kind: "info", text: "x" });
    expect(notified).toBe(0);
    expect(manager.getState()).toBe(before);
    finishers[0]!(0.1);
    await new Promise((r) => setTimeout(r, 0));
    expect(notified).toBeGreaterThan(0);
    expect(manager.getState().agents[0]!.iteration).toBe(2);
    await manager.stopAll();
  });

  test("stopAll kills running agents and waits for pending closes", async () => {
    const { manager, kills } = setup(5);
    const a = manager.spawnAgent(mkPrd("a"));
    manager.spawnAgent(mkPrd("b"));
    const closing = manager.removeAgent(a.getState().id);
    await manager.stopAll();
    await closing;
    expect(kills()).toBe(2);
    expect(manager.getState().agents.every((x) => x.status === "stopped")).toBe(true);
    expect(manager.getState().runningCount).toBe(0);
  });
});
