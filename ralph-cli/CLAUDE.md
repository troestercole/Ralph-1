# ralph-cli

A multi-agent terminal UI for running Ralph PRD loops. It replaces the single-agent `../ralph.js` script. Each tab runs one agent that works through a PRD (`prd/backlog/<name>/project.md` + `progress.md`) by running `claude -p … --output-format stream-json --verbose` in a loop, optionally sandboxed with `yolobox`. The output is parsed and streamed into a scrollable log. The full spec is in `../prd/backlog/ralph-cli-tui/project.md`, and the per-task implementation notes are in `progress.md` next to it.

Stack: Bun (>= 1.3.14), OpenTUI (`@opentui/core` + `@opentui/react`), React 19, TypeScript.

## Commands

```bash
bun install
bun dev                 # run with --watch (flags: --iterations/-n, --yolobox, --prd-dir, --help)
bun test                # all tests (bun:test)
bun run typecheck       # tsc --noEmit
bun run build           # standalone binary -> dist/ralph (bun build --compile)
bun run install-cli     # build, then copy into $RALPH_INSTALL_DIR / $BUN_INSTALL/bin / ~/.bun/bin
bun link                # dev global install: `ralph` runs src/index.tsx directly
```

Run `bun test` and `bun run typecheck` before committing. Both should pass cleanly.

## Layout

- `src/index.tsx`: entry point (bun shebang, and the `bin` target). It parses args, runs the preflight check, then calls `createCliRenderer({ exitOnCtrlC: false })` and renders `<App>`.
- `src/App.tsx`: `App` owns the modal and quit-dialog state and the quit flow. `AppLayout` is the testable layout (TabBar / AgentPanel or EmptyState / StatusBar, plus overlays) and has the single global `useKeyboard` handler.
- `src/components/`: TabBar (`<status-tab-select>`, a `TabSelectRenderable` subclass in `StatusTabSelect.ts` that colors the status icons), AgentPanel (a sticky-bottom `<scrollbox>`), LogEntry, SpawnModal, StatusBar, QuitConfirm, EmptyState.
- `src/hooks/`: thin `useSyncExternalStore` wrappers. `useAgent(runner)` and `useAgentManager(opts)`.
- `src/lib/`: everything that doesn't depend on React.
  - `agent.ts`: `AgentRunner`, the iteration loop for one agent (status, iteration, cost, logs capped at 5000).
  - `agentManager.ts`: `AgentManager`, which handles tabs, the active tab, total cost (including closed tabs), and `stopAll()`.
  - `process.ts`: builds the claude or yolobox command and spawns it (strips `CLAUDECODE` from the env, SIGTERM then SIGKILL).
  - `parser.ts`: line-buffered stream-json parser and `messageToEntries`. `format.ts` holds the plain-text rendering of log entries.
  - `args.ts` (flags and `USAGE`), `discover.ts` (PRD discovery), `prompt.ts` (`buildPrompt`, ported from ralph.js), `preflight.ts` (yolobox on PATH), `keys.ts` (global key mapping), `status.ts` (status icons, colors, labels), `theme.ts` (the palette and border style).
- `scripts/install-cli.ts`: the install-cli helper (dev only, not published).

## Conventions and gotchas

- Never call `process.exit()`. Quit with `await manager.stopAll()` followed by `renderer.destroy()`. The CLI's error paths set `process.exitCode` and return before the renderer is created.
- Keep logic in `src/lib/` as pure functions or plain classes with injectable dependencies (spawner, `which`, `countOpenTasks`) so it can be unit tested. Components export pure helpers (for example `statusBarLayout`, `tabOptions`) and the tests cover those.
- Colors and borders come only from `src/lib/theme.ts` (`COLORS`, `BORDER_STYLE`). `theme.test.ts` fails if any other non-test source file hardcodes a hex color or a `borderStyle="…"` literal.
- An agent only finishes as `complete` when the final `result` message carries the completion signal and `countOpenTasks(prd) === 0`. Don't loosen that check.
- Keyboard ownership: tab switching (`[`/`]`/←/→) belongs to the focused `<tab-select>`, and Escape and Enter belong to the open overlay. The global handler (`globalKeyAction`) only handles c/x/q/Ctrl+C and is gated while an overlay is open. Don't handle the same key in two places, or each press will move twice.
- `StatusTabSelect.ts` reads private `TabSelectRenderable` fields (`scrollOffset`, `maxVisibleTabs`). Re-check it whenever you upgrade OpenTUI.
- Tests: UI tests use `testRender` from `@opentui/react/test-utils` with fake spawners. Ctrl+C tests need `exitOnCtrlC: false` passed to `testRender`. After `pressEscape()`, wait about 100ms because of the input parser's escape timeout.
- The `--compile` build is required. A plain `bun build` bundle breaks on OpenTUI's per-platform native packages.
