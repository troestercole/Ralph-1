# ralph-cli

A multi-agent terminal UI for running Ralph PRD loops. It replaces the single-agent `../ralph.js` script. Each tab runs one agent that works through a PRD (`prd/backlog/<name>/project.md` + `progress.md`) by running `claude -p … --output-format stream-json --verbose` in a loop, optionally sandboxed with `yolobox`. The output is parsed and streamed into a scrollable log. The full spec is in `../prd/backlog/ralph-cli-tui/project.md`, and the per-task implementation notes are in `progress.md` next to it.

Stack: Bun (>= 1.3.14), OpenTUI (`@opentui/core` + `@opentui/react`), React 19, TypeScript.

## Commands

```bash
bun install
bun dev                 # run with --watch (flags below)
bun test                # all tests (bun:test)
bun run typecheck       # tsc --noEmit
bun run build           # standalone binary -> dist/ralph (bun build --compile)
bun run install-cli     # build, then copy into $RALPH_INSTALL_DIR / $BUN_INSTALL/bin / ~/.bun/bin
bun link                # dev global install: `ralph` runs src/index.tsx directly
```

Run `bun test` and `bun run typecheck` before committing. Both should pass cleanly.

CLI flags: `--iterations/-n <n>` (default 30), `--yolobox` / `--no-yolobox`, `--prd-dir <path>` (default `prd/backlog`), `--workspace-mode <none|worktree|copy-on-write>` (default `none`), `--workspace-dir <path>` (default `~/.ralph`), `--help/-h`.

**Config file**: a `.ralph.toml` in the directory ralph is started from sets defaults for every flag (kebab-case keys like the flags; snake_case also accepted). CLI flags override it. Unknown keys and bad values are startup errors, but `--help` skips loading the config. `ralph --help` shows an example.

**Workspaces** (`--workspace-mode`): with `none`, agents work in the current directory. Otherwise each agent gets its own copy of the repo at `<workspace-dir>/<repo>-<hash>/<prd>` on branch `ralph/<prd>`, created before its first iteration:
- `worktree`: `git worktree add` (only committed files; an uncommitted PRD folder is copied in). Needs a git repo.
- `copy-on-write`: clones the whole repo with `cp -cR` (APFS clonefile) on macOS or `cp -R --reflink=auto` on Linux, so untracked files and `node_modules` come along almost for free. Falls back to a plain copy if cloning isn't supported, and works outside git (no branch).
Workspaces are never deleted by ralph: spawning the same PRD again reuses the workspace. The workspace dir must be outside the project.

## Layout

- `src/index.tsx`: entry point (bun shebang, and the `bin` target). It loads `.ralph.toml`, parses args over it, runs the preflight check, builds the workspace preparer, then calls `createCliRenderer({ exitOnCtrlC: false })` and renders `<App>`.
- `src/App.tsx`: `App` owns the modal and quit-dialog state and the quit flow. `AppLayout` is the testable layout (TabBar / AgentPanel or EmptyState / StatusBar, plus overlays) and has the single global `useKeyboard` handler.
- `src/components/`: TabBar (`<status-tab-select>`, a `TabSelectRenderable` subclass in `StatusTabSelect.ts` that colors the status icons), AgentPanel (a sticky-bottom `<scrollbox>`), LogEntry, SpawnModal, StatusBar, QuitConfirm, EmptyState.
- `src/hooks/`: thin `useSyncExternalStore` wrappers. `useAgent(runner)` and `useAgentManager(opts)`.
- `src/lib/`: everything that doesn't depend on React.
  - `agent.ts`: `AgentRunner`, the iteration loop for one agent (status, iteration, cost, logs capped at 5000). With `prepareWorkspace` set, it creates the workspace first and runs in it.
  - `workspace.ts`: `prepareWorkspace` (worktree / copy-on-write creation and reuse, path mapping into the workspace), `findRepoRoot`, `expandPath`. Uses an injectable `exec`.
  - `config.ts`: `loadConfig` / `configFromToml` for `.ralph.toml` (parsed with `Bun.TOML`).
  - `agentManager.ts`: `AgentManager`, which handles tabs, the active tab, total cost (including closed tabs), and `stopAll()`.
  - `process.ts`: builds the claude or yolobox command and spawns it (strips `CLAUDECODE` from the env, SIGTERM then SIGKILL).
  - `parser.ts`: line-buffered stream-json parser and `messageToEntries`. `format.ts` holds the plain-text rendering of log entries.
  - `args.ts` (flags, `parseCliArgs(argv, configDefaults)` and `USAGE`), `discover.ts` (PRD discovery), `prompt.ts` (`buildPrompt`, ported from ralph.js), `preflight.ts` (yolobox/git on PATH, repo present for worktrees, workspace dir outside the project), `keys.ts` (global key mapping), `status.ts` (status icons, colors, labels), `theme.ts` (the palette and border style).
- `scripts/install-cli.ts`: the install-cli helper (dev only, not published).

## Conventions and gotchas

- Never call `process.exit()`. Quit with `await manager.stopAll()` followed by `renderer.destroy()`. The CLI's error paths set `process.exitCode` and return before the renderer is created.
- Keep logic in `src/lib/` as pure functions or plain classes with injectable dependencies (spawner, `which`, `countOpenTasks`) so it can be unit tested. Components export pure helpers (for example `statusBarLayout`, `tabOptions`) and the tests cover those.
- Colors and borders come only from `src/lib/theme.ts` (`COLORS`, `BORDER_STYLE`). `theme.test.ts` fails if any other non-test source file hardcodes a hex color or a `borderStyle="…"` literal.
- An agent only finishes as `complete` when the final `result` message carries the completion signal and `countOpenTasks(prd) === 0`. Don't loosen that check. In workspace mode that count reads the workspace's copy of project.md, not the original.
- In workspace mode `AgentState.prd` stays the original PRD (tab names and the spawn modal's "already running" check key on `prd.dir`); the mapped PRD and cwd only live inside the runner. `AgentState.workspace` records the path and branch.
- Paths from git are real paths (`/private/tmp` on macOS), so `mapPath` compares realpaths. Keep that in mind when adding path logic.
- Keyboard ownership: tab switching (`[`/`]`/←/→) belongs to the focused `<tab-select>`, and Escape and Enter belong to the open overlay. The global handler (`globalKeyAction`) only handles c/x/q/Ctrl+C and is gated while an overlay is open. Don't handle the same key in two places, or each press will move twice.
- `StatusTabSelect.ts` reads private `TabSelectRenderable` fields (`scrollOffset`, `maxVisibleTabs`). Re-check it whenever you upgrade OpenTUI.
- Tests: UI tests use `testRender` from `@opentui/react/test-utils` with fake spawners. Ctrl+C tests need `exitOnCtrlC: false` passed to `testRender`. After `pressEscape()`, wait about 100ms because of the input parser's escape timeout.
- The `--compile` build is required. A plain `bun build` bundle breaks on OpenTUI's per-platform native packages.
