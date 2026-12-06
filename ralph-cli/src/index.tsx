#!/usr/bin/env bun
import { createCliRenderer } from "@opentui/core";
import { createRoot } from "@opentui/react";
import { App } from "./App.tsx";
import { USAGE, parseCliArgs } from "./lib/args.ts";
import { loadConfig } from "./lib/config.ts";
import { preflight } from "./lib/preflight.ts";
import { expandPath, findRepoRoot, prepareWorkspace } from "./lib/workspace.ts";

const cwd = process.cwd();
// --help must work even with a broken .ralph.toml, so check for it before loading the config.
const wantsHelp = Bun.argv.slice(2).some((a) => a === "--help" || a === "-h");
const config = wantsHelp ? ({ ok: true, defaults: {}, path: null } as const) : loadConfig(cwd);
const parsed = config.ok ? parseCliArgs(Bun.argv.slice(2), config.defaults) : null;

const workspaceMode = parsed?.ok ? parsed.options.workspaceMode : "none";
const repoRoot = workspaceMode === "none" ? null : findRepoRoot(cwd);
const workspaceRoot = parsed?.ok ? expandPath(parsed.options.workspaceDir, cwd) : undefined;
const preflightError =
  parsed?.ok && !parsed.options.help ? preflight(parsed.options, undefined, { repoRoot, workspaceRoot, cwd }) : null;

if (!config.ok) {
  // No renderer exists yet, so report and set the exit code instead of calling process.exit().
  console.error(`ralph: ${config.error}`);
  process.exitCode = 1;
} else if (!parsed!.ok) {
  console.error(`ralph: ${parsed!.error}\n\n${USAGE}`);
  process.exitCode = 1;
} else if (parsed!.options.help) {
  console.log(USAGE);
} else if (preflightError) {
  // Fail before the renderer takes over the terminal, so the message stays readable.
  console.error(`ralph: ${preflightError}`);
  process.exitCode = 1;
} else {
  const { iterations, yolobox, prdDir } = parsed!.options;
  const prepare =
    workspaceMode === "none"
      ? undefined
      : (prd: Parameters<typeof prepareWorkspace>[0]) =>
          prepareWorkspace(prd, {
            mode: workspaceMode,
            root: workspaceRoot!,
            repoRoot: repoRoot ?? cwd,
            git: repoRoot !== null,
            cwd,
          });
  // Never call process.exit() directly — use renderer.destroy() for clean terminal teardown.
  const renderer = await createCliRenderer({ exitOnCtrlC: false });
  createRoot(renderer).render(
    <App
      iterations={iterations}
      useYolobox={yolobox}
      prdDir={prdDir}
      workspaceMode={workspaceMode}
      prepareWorkspace={prepare}
    />,
  );
}
