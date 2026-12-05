#!/usr/bin/env bun
import { createCliRenderer } from "@opentui/core";
import { createRoot } from "@opentui/react";
import { App } from "./App.tsx";
import { parseCliArgs } from "./lib/args.ts";
import { preflight } from "./lib/preflight.ts";

const USAGE = `Usage: ralph [options]

Options:
  -n, --iterations <n>  Max iterations per agent (default: 30)
      --yolobox         Run agents inside the yolobox sandbox
      --prd-dir <path>  PRD directory to scan (default: prd/backlog)
  -h, --help            Show this help`;

const parsed = parseCliArgs(Bun.argv.slice(2));
const preflightError = parsed.ok && !parsed.options.help ? preflight(parsed.options) : null;

if (!parsed.ok) {
  // No renderer exists yet, so report and set the exit code instead of calling process.exit().
  console.error(`ralph: ${parsed.error}\n\n${USAGE}`);
  process.exitCode = 1;
} else if (parsed.options.help) {
  console.log(USAGE);
} else if (preflightError) {
  // Fail before the renderer takes over the terminal, so the message stays readable.
  console.error(`ralph: ${preflightError}`);
  process.exitCode = 1;
} else {
  const { iterations, yolobox, prdDir } = parsed.options;
  // Never call process.exit() directly — use renderer.destroy() for clean terminal teardown.
  const renderer = await createCliRenderer({ exitOnCtrlC: false });
  createRoot(renderer).render(<App iterations={iterations} useYolobox={yolobox} prdDir={prdDir} />);
}
