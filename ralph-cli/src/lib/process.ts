import { spawn, type ChildProcess } from "node:child_process";
import { StreamJsonParser, type StreamMessage } from "./parser";

/** Executable plus arguments for one agent iteration. */
export interface Command {
  cmd: string;
  args: string[];
}

const CLAUDE_FLAGS = ["--output-format", "stream-json", "--verbose"];

/**
 * Build the command for one iteration.
 * - default: `claude -p <prompt> --output-format stream-json --verbose`
 * - yolobox: `yolobox claude --claude-config --git-config -- -p <prompt> --output-format stream-json --verbose`
 */
export function buildCommand(prompt: string, opts: { yolobox?: boolean } = {}): Command {
  const claudeArgs = ["-p", prompt, ...CLAUDE_FLAGS];
  if (opts.yolobox) {
    return { cmd: "yolobox", args: ["claude", "--claude-config", "--git-config", "--", ...claudeArgs] };
  }
  return { cmd: "claude", args: claudeArgs };
}

/** How a child process ended. */
export interface ProcessExit {
  /** Exit code, or null if killed by a signal or it never started. */
  code: number | null;
  signal: NodeJS.Signals | null;
  /** The last `result` message seen on stdout, if any. */
  result: StreamMessage | null;
  /** Set when the process couldn't be spawned (e.g. binary not found). */
  spawnError?: Error;
  /** True if `kill()` was called on the handle. */
  killed: boolean;
}

export interface RunOptions {
  /** Working directory for the child. Should match the cwd used by `buildPrompt`. */
  cwd?: string;
  /** Called for every parsed stream-json message on stdout. */
  onMessage?: (msg: StreamMessage) => void;
  /** Called with decoded stderr chunks. */
  onStderr?: (text: string) => void;
  /** Extra env vars; merged over process.env (with CLAUDECODE removed). */
  env?: Record<string, string | undefined>;
}

export interface ProcessHandle {
  pid: number | undefined;
  /** Resolves once the process has exited and stdout has been fully parsed. Never rejects. */
  done: Promise<ProcessExit>;
  /** SIGTERM, then SIGKILL if still alive after `timeoutMs`. Resolves when the process has exited. */
  kill(timeoutMs?: number): Promise<ProcessExit>;
}

/** Spawn one agent iteration (claude or yolobox) and stream its parsed output. */
export function spawnAgentProcess(
  prompt: string,
  opts: RunOptions & { yolobox?: boolean } = {},
): ProcessHandle {
  return runProcess(buildCommand(prompt, { yolobox: opts.yolobox }), opts);
}

/** Child env: inherit, but drop CLAUDECODE so a nested `claude` doesn't think it's inside a session. */
export function childEnv(extra: Record<string, string | undefined> = {}): Record<string, string> {
  const env: Record<string, string | undefined> = { ...process.env, ...extra };
  delete env.CLAUDECODE;
  return Object.fromEntries(Object.entries(env).filter((e): e is [string, string] => e[1] !== undefined));
}

/** Spawn an arbitrary command and parse its stdout as stream-json. Exposed for tests. */
export function runProcess(command: Command, opts: RunOptions = {}): ProcessHandle {
  const parser = new StreamJsonParser();
  // Decode per process: StreamJsonParser's own Uint8Array decoder is module-level and would be
  // shared (and corrupted) across concurrent agents, so always hand it strings.
  const stdoutDecoder = new TextDecoder();
  const stderrDecoder = new TextDecoder();
  let result: StreamMessage | null = null;
  let killed = false;
  let spawnError: Error | undefined;

  const dispatch = (msgs: StreamMessage[]) => {
    for (const msg of msgs) {
      if (msg.type === "result") result = msg;
      opts.onMessage?.(msg);
    }
  };

  let child: ChildProcess;
  const done = new Promise<ProcessExit>((resolve) => {
    let settled = false;
    const finish = (code: number | null, signal: NodeJS.Signals | null) => {
      if (settled) return;
      settled = true;
      dispatch(parser.push(stdoutDecoder.decode()));
      dispatch(parser.flush());
      const tail = stderrDecoder.decode();
      if (tail) opts.onStderr?.(tail);
      resolve({ code, signal, result, killed, ...(spawnError ? { spawnError } : {}) });
    };

    child = spawn(command.cmd, command.args, {
      cwd: opts.cwd,
      env: childEnv(opts.env),
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout?.on("data", (chunk: Buffer) => dispatch(parser.push(stdoutDecoder.decode(chunk, { stream: true }))));
    child.stderr?.on("data", (chunk: Buffer) => {
      const text = stderrDecoder.decode(chunk, { stream: true });
      if (text) opts.onStderr?.(text);
    });
    child.on("error", (err) => {
      spawnError = err;
      // If the binary never started, 'close' may not follow; settle now.
      if (child.pid === undefined) finish(null, null);
    });
    // 'close' fires after stdio streams end, so all output has been parsed.
    child.on("close", (code, signal) => finish(code, signal));
  });

  const kill = async (timeoutMs = 3000): Promise<ProcessExit> => {
    killed = true;
    if (child.exitCode === null && child.signalCode === null && child.pid !== undefined) {
      child.kill("SIGTERM");
      const timer = setTimeout(() => {
        if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
      }, timeoutMs);
      const exit = await done;
      clearTimeout(timer);
      return { ...exit, killed: true };
    }
    return { ...(await done), killed: true };
  };

  return { pid: child!.pid, done, kill };
}
