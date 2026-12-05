import { describe, expect, test } from "bun:test";
import type { Prd } from "../types";
import { AgentRunner, type Spawner } from "./agent";
import type { ProcessExit } from "./process";
import type { StreamMessage } from "./parser";

const prd: Prd = { name: "demo", dir: "/p/demo", projectFile: "/p/demo/project.md", progressFile: "/p/demo/progress.md" };

type Script = { messages?: StreamMessage[]; stderr?: string; exit?: Partial<ProcessExit> };

/** Fake spawner: each call plays the next script synchronously-ish. */
function fakeSpawner(scripts: Script[]) {
  const calls: { prompt: string; yolobox?: boolean }[] = [];
  const spawn: Spawner = (prompt, opts) => {
    const s = scripts[calls.length] ?? { exit: { code: 0 } };
    calls.push({ prompt, yolobox: opts.yolobox });
    let result: StreamMessage | null = null;
    const done = (async () => {
      await Promise.resolve();
      for (const m of s.messages ?? []) {
        if (m.type === "result") result = m;
        opts.onMessage?.(m);
      }
      if (s.stderr) opts.onStderr?.(s.stderr);
      return { code: 0, signal: null, result, killed: false, ...s.exit } as ProcessExit;
    })();
    return { pid: 1, done, kill: async () => ({ ...(await done), killed: true }) };
  };
  return { spawn, calls };
}

const result = (text: string, cost = 0.1): StreamMessage => ({
  type: "result",
  result: text,
  total_cost_usd: cost,
  num_turns: 2,
  duration_ms: 1000,
});

describe("AgentRunner", () => {
  test("completes when signal is present and no open tasks remain", async () => {
    const { spawn, calls } = fakeSpawner([
      { messages: [{ type: "assistant", message: { content: [{ type: "text", text: "hi" }] } }, result("did a task")] },
      { messages: [result("<promise>COMPLETE</promise>")] },
    ]);
    const runner = new AgentRunner({ id: "a", prd, maxIterations: 5, spawn, countOpenTasks: () => 0, cwd: "/p" });
    const s = await runner.finished;
    expect(s.status).toBe("complete");
    expect(s.iteration).toBe(2);
    expect(calls).toHaveLength(2);
    expect(s.costUsd).toBeCloseTo(0.2);
    expect(s.logs.some((e) => e.kind === "text" && e.text === "hi")).toBe(true);
    expect(calls[0]!.prompt).toContain("@demo/project.md");
  });

  test("keeps iterating when signal is present but tasks remain, then stops at max", async () => {
    const { spawn, calls } = fakeSpawner([
      { messages: [result("<promise>COMPLETE</promise>")] },
      { messages: [result("<promise>COMPLETE</promise>")] },
    ]);
    const runner = new AgentRunner({ id: "a", prd, maxIterations: 2, spawn, countOpenTasks: () => 3 });
    const s = await runner.finished;
    expect(s.status).toBe("stopped");
    expect(s.reason).toContain("max iterations");
    expect(calls).toHaveLength(2);
    expect(s.logs.some((e) => e.kind === "info" && e.text.includes("3 task(s) are still unchecked"))).toBe(true);
  });

  test("ignores an inline (quoted) signal", async () => {
    const { spawn } = fakeSpawner([{ messages: [result("checks for <promise>COMPLETE</promise> now")] }]);
    let counted = 0;
    const s = await new AgentRunner({ id: "a", prd, maxIterations: 1, spawn, countOpenTasks: () => (counted++, 0) })
      .finished;
    expect(s.status).toBe("stopped");
    expect(counted).toBe(0);
  });

  test("errors on non-zero exit without a result, and logs stderr lines", async () => {
    const { spawn, calls } = fakeSpawner([{ stderr: "boom\npartial", exit: { code: 1 } }]);
    const s = await new AgentRunner({ id: "a", prd, maxIterations: 5, spawn }).finished;
    expect(s.status).toBe("error");
    expect(s.reason).toContain("code 1");
    expect(calls).toHaveLength(1);
    const errors = s.logs.filter((e) => e.kind === "error").map((e) => (e as { text: string }).text);
    expect(errors).toEqual(["boom", "partial", "Error in iteration 1: Process exited with code 1"]);
  });

  test("errors when the binary cannot be spawned", async () => {
    const { spawn } = fakeSpawner([{ exit: { code: null, spawnError: new Error("ENOENT") } }]);
    const s = await new AgentRunner({ id: "a", prd, maxIterations: 5, spawn, yolobox: true }).finished;
    expect(s.status).toBe("error");
    expect(s.reason).toContain("Failed to start yolobox");
  });

  test("notifies subscribers and stop() ends the loop", async () => {
    let release!: () => void;
    let killed = false;
    const spawn: Spawner = () => {
      const done = new Promise<ProcessExit>((r) => {
        release = () => r({ code: null, signal: "SIGTERM", result: null, killed });
      });
      return { pid: 1, done, kill: async () => ((killed = true), release(), { ...(await done), killed: true }) };
    };
    const runner = new AgentRunner({ id: "a", prd, maxIterations: 5, spawn });
    let notified = 0;
    runner.subscribe(() => notified++);
    await Promise.resolve();
    expect(runner.getState().status).toBe("running");
    expect(runner.getState().iteration).toBe(1);
    await runner.stop();
    expect(runner.getState().status).toBe("stopped");
    expect(runner.getState().reason).toBe("Killed by user");
    expect(notified).toBeGreaterThan(0);
  });
});
