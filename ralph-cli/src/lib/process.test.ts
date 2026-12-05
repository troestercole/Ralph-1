import { describe, expect, test } from "bun:test";
import { buildCommand, childEnv, runProcess } from "./process";
import type { StreamMessage } from "./parser";

const bun = process.execPath;

describe("buildCommand", () => {
  test("default runs claude directly", () => {
    expect(buildCommand("do it")).toEqual({
      cmd: "claude",
      args: ["-p", "do it", "--output-format", "stream-json", "--verbose"],
    });
  });

  test("yolobox wraps claude", () => {
    expect(buildCommand("do it", { yolobox: true })).toEqual({
      cmd: "yolobox",
      args: ["claude", "--claude-config", "--git-config", "--", "-p", "do it", "--output-format", "stream-json", "--verbose"],
    });
  });
});

test("childEnv drops CLAUDECODE", () => {
  const prev = process.env.CLAUDECODE;
  process.env.CLAUDECODE = "1";
  try {
    const env = childEnv({ EXTRA: "x" });
    expect(env.CLAUDECODE).toBeUndefined();
    expect(env.EXTRA).toBe("x");
  } finally {
    if (prev === undefined) delete process.env.CLAUDECODE;
    else process.env.CLAUDECODE = prev;
  }
});

describe("runProcess", () => {
  test("parses stdout messages, forwards stderr, keeps last result", async () => {
    const script = `
      const w = (o) => process.stdout.write(JSON.stringify(o) + "\\n");
      w({ type: "system", subtype: "init" });
      process.stdout.write("not json\\n");
      process.stderr.write("warn: héllo");
      w({ type: "assistant", message: { content: [{ type: "text", text: "ünïcode" }] } });
      process.stdout.write(JSON.stringify({ type: "result", result: "ok", env: process.env.CLAUDECODE ?? null }));
    `;
    const msgs: StreamMessage[] = [];
    let stderr = "";
    const handle = runProcess(
      { cmd: bun, args: ["-e", script] },
      { onMessage: (m) => msgs.push(m), onStderr: (t) => (stderr += t), env: { CLAUDECODE: "1" } },
    );
    const exit = await handle.done;
    expect(exit.code).toBe(0);
    expect(exit.killed).toBe(false);
    expect(msgs.map((m) => m.type)).toEqual(["system", "assistant", "result"]);
    expect(msgs[1]!.message.content[0].text).toBe("ünïcode");
    expect(exit.result).toEqual({ type: "result", result: "ok", env: null });
    expect(stderr).toBe("warn: héllo");
  });

  test("reports non-zero exit codes", async () => {
    const exit = await runProcess({ cmd: bun, args: ["-e", "process.exit(3)"] }).done;
    expect(exit.code).toBe(3);
    expect(exit.result).toBeNull();
  });

  test("reports a missing binary without throwing", async () => {
    const exit = await runProcess({ cmd: "ralph-definitely-not-a-binary", args: [] }).done;
    expect(exit.spawnError).toBeDefined();
    expect(exit.code).toBeNull();
  });

  test("kill sends SIGTERM", async () => {
    const handle = runProcess({ cmd: bun, args: ["-e", "setInterval(() => {}, 1000)"] });
    const exit = await handle.kill(2000);
    expect(exit.killed).toBe(true);
    expect(exit.signal).toBe("SIGTERM");
  });

  test("kill escalates to SIGKILL when SIGTERM is ignored", async () => {
    const script = `process.on("SIGTERM", () => {}); console.log("{}"); setInterval(() => {}, 1000);`;
    let ready!: () => void;
    const started = new Promise<void>((r) => (ready = r));
    const handle = runProcess({ cmd: bun, args: ["-e", script] }, { onMessage: () => ready() });
    await started; // make sure the SIGTERM handler is installed
    const exit = await handle.kill(200);
    expect(exit.signal).toBe("SIGKILL");
  });
});
