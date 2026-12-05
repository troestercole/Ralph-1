#!/usr/bin/env bun
import { createCliRenderer } from "@opentui/core";
import { createRoot } from "@opentui/react";
import { App } from "./App.tsx";
import { USAGE, parseCliArgs } from "./lib/args.ts";
import { preflight } from "./lib/preflight.ts";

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
