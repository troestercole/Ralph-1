import { afterEach, describe, expect, test } from "bun:test";
import { act } from "react";
import { testRender } from "@opentui/react/test-utils";
import { AgentPanel } from "./AgentPanel.tsx";
import { AgentRunner, type Spawner } from "../lib/agent.ts";
import type { ProcessExit } from "../lib/process.ts";

const prd = { name: "snackbar", dir: "/p/snackbar", projectFile: "/p/snackbar/project.md", progressFile: "/p/snackbar/progress.md" };

/** Emits a scripted conversation, then hangs until killed. */
const scriptedSpawn: Spawner = (_prompt, opts) => {
  let resolve!: (e: ProcessExit) => void;
  const done = new Promise<ProcessExit>((r) => (resolve = r));
  opts.onMessage?.({ type: "system", subtype: "init", session_id: "sess-1", model: "opus", tools: ["Read", "Bash"] });
  opts.onMessage?.({
    type: "assistant",
    message: {
      content: [
        { type: "thinking", thinking: "Analyzing the project" },
        { type: "text", text: "I'll start with the theme." },
        { type: "tool_use", id: "t1", name: "Bash", input: { command: "npm install" } },
      ],
    },
  });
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

let cleanup: (() => Promise<void>) | undefined;
afterEach(async () => {
  await cleanup?.();
  cleanup = undefined;
});

describe("AgentPanel", () => {
  test("renders header and parsed log entries", async () => {
    const runner = new AgentRunner({ id: "a1", prd, maxIterations: 30, cwd: "/p", spawn: scriptedSpawn, countOpenTasks: () => 1 });
    await Bun.sleep(0);
    const setup = await testRender(<AgentPanel runner={runner} />, { width: 80, height: 12 });
    cleanup = async () => {
      act(() => setup.renderer.destroy());
      await runner.stop();
    };
    await setup.renderOnce();
    const frame = setup.captureCharFrame();
    expect(frame).toContain("snackbar Running");
    expect(frame).toContain("Iteration 1");
    expect(frame).toContain("Session sess-1 · opus · 2 tools");
    expect(frame).toContain("[thinking] Analyzing the project");
    expect(frame).toContain("Claude: I'll start with the theme.");
    expect(frame).toContain("tool Bash npm install");
  });

  test("auto-scrolls to the newest output as it arrives", async () => {
    let emit!: (msg: unknown) => void;
    const liveSpawn: Spawner = (_prompt, opts) => {
      let resolve!: (e: ProcessExit) => void;
      const done = new Promise<ProcessExit>((r) => (resolve = r));
      emit = (msg) => opts.onMessage?.(msg as never);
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
    const say = (text: string) => emit({ type: "assistant", message: { content: [{ type: "text", text }] } });

    const runner = new AgentRunner({ id: "a1", prd, maxIterations: 30, cwd: "/p", spawn: liveSpawn, countOpenTasks: () => 1 });
    await Bun.sleep(0);
    for (let i = 1; i <= 30; i++) say(`line ${i}`);
    const setup = await testRender(<AgentPanel runner={runner} />, { width: 60, height: 10 });
    cleanup = async () => {
      act(() => setup.renderer.destroy());
      await runner.stop();
    };
    await setup.renderOnce();
    let frame = setup.captureCharFrame();
    expect(frame).toContain("Claude: line 30");
    expect(frame).not.toMatch(/Claude: line 1 *$/m);

    // Output that arrives after mount keeps the view pinned to the bottom.
    act(() => {
      for (let i = 31; i <= 45; i++) say(`line ${i}`);
    });
    await setup.renderOnce();
    await setup.renderOnce();
    frame = setup.captureCharFrame();
    expect(frame).toContain("Claude: line 45");
    expect(frame).not.toContain("Claude: line 30");
  });
});
