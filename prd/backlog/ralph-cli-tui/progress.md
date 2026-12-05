## 2026-12-05 — Scaffold Bun + OpenTUI React project

- Ran `bunx create-tui@latest -t react --no-git ralph-cli` (OpenTUI core/react 0.9.13, React 19.3, Bun 1.3.14).
- Restructured: `src/index.tsx` is now the entry point (shebang, `createCliRenderer({ exitOnCtrlC: false })`), root UI moved to `src/App.tsx` (placeholder empty state).
- Added `bunfig.toml`, `start` script, version/description in `package.json`; updated README.
- Verified: `bun run typecheck` passes; TUI renders "No agents running / Press c" in a pty.
- Notes for next tasks: `components/`, `hooks/`, `lib/`, `types.ts` not created yet — add them as each task lands. `bin` field and `--help` are separate tasks.

## 2026-12-05 — CLI arg parsing

- Added `src/lib/args.ts`: pure `parseCliArgs(argv)` built on `node:util` `parseArgs` (strict). Supports `--iterations`/`-n` (positive integer, default 30), `--yolobox`, `--prd-dir` (default `prd/backlog`), `--help`/`-h`. Returns `{ ok, options | error }` and never exits on its own.
- `src/index.tsx` parses `Bun.argv`. On a bad flag it prints the error plus usage to stderr and sets `process.exitCode = 1`, and `--help` prints usage. Neither path creates the renderer and neither calls `process.exit()`. Valid options go to `<App iterations useYolobox prdDir />`. The empty state shows them for now.
- Added `src/lib/args.test.ts` (6 tests, `bun test`). Typecheck passes, and the TUI renders the flags in a pty.
- Notes: the `--help` flag task is basically done already (usage text lives in `index.tsx`), so check it off once it's confirmed. The yolobox pre-flight check should go in `index.tsx` before `createCliRenderer`.

## 2026-12-05 — PRD discovery

- Added `src/types.ts` with the `Prd` type (`name`, `dir`, `projectFile`, `progressFile`, all absolute paths).
- Added `src/lib/discover.ts`: `discoverPrds(prdDir, cwd = process.cwd())` resolves `prdDir` against cwd and returns direct subdirectories that contain `project.md`, including symlinked dirs, sorted by name. It returns `[]` if the dir is missing, unreadable, or a file.
- Added `src/lib/discover.test.ts` (5 tests). All 11 tests pass and typecheck passes. Run from the repo root, it finds `ralph-cli-tui`.
- Notes: nothing calls it yet. SpawnModal should call `discoverPrds(prdDir)` when it opens so newly added PRDs show up. `progressFile` may not exist; the prompt builder has to handle that.

## 2026-12-05 — Prompt builder

- Added `src/lib/prompt.ts`: `buildPrompt(prd, cwd = process.cwd())`, ported from ralph.js. It emits the same text, but `@` paths are now relative to `cwd` (the agent's working directory) and not to the script's location, and they always use forward slashes.
- Added `src/lib/prompt.test.ts` (4 tests). One of them asserts the exact ralph.js layout. All 15 tests pass and typecheck passes.
- Notes: the prompt doesn't read file contents. Claude resolves the `@` references itself, so a missing progress.md is fine. Spawn the child process with `cwd` set to the same directory used here, which is process.cwd() by default. ralph.js also unsets the `CLAUDECODE` env var for the child, and `lib/process.ts` should do the same.

## 2026-12-05 — Stream-json parser

- Added a `LogEntry` union to `src/types.ts` with these kinds: `init`, `thinking`, `text`, `tool`, `tool-result`, `tool-error`, `result`, plus free-form `info`/`error` for stderr and iteration markers.
- Added `src/lib/parser.ts`:
  - `StreamJsonParser`: line-buffered. `push(chunk)` accepts a string or Uint8Array and decodes multi-byte UTF-8 safely across chunks. `flush()` handles a trailing line when the stream closes. Non-JSON lines are skipped.
  - `messageToEntries(msg)`: ports ralph.js `handleMessage`. Thinking previews are capped at 200 chars, tool results show 5 lines plus a `moreLines` count, and errors show 3 lines. Tool results fall back to `block.content` (a string or text blocks) when `tool_use_result.stdout/stderr` is missing, because ralph.js only showed Bash output.
  - `toolDetail`, `formatResultSummary` (prints "Done: N turns, X.Xs, $Y.YYYY"), `hasCompleteSignal(msg)`, and `COMPLETE_SIGNAL`.
- Added `src/lib/parser.test.ts` (9 tests). All 24 tests pass and typecheck passes.
- Notes for useAgent: ralph.js detects COMPLETE only from the final `result` message's text. `hasCompleteSignal` also matches assistant text blocks. To avoid false positives (for example, Claude quoting the instructions), it's probably safest to check only `type === "result"` messages. Cost for the status bar comes from `result.costUsd`, summed per iteration.

## 2026-12-05 — Child process spawner

- Added `src/lib/process.ts`:
  - `buildCommand(prompt, { yolobox })` is pure and returns `{ cmd, args }` for the claude and yolobox modes, matching the PRD exactly.
  - `spawnAgentProcess(prompt, { yolobox, cwd, onMessage, onStderr, env })` wraps `runProcess(command, opts)`. It spawns with `stdio: ['ignore','pipe','pipe']` and an env that inherits `process.env` minus `CLAUDECODE` (`childEnv`). It streams stdout through `StreamJsonParser` into `onMessage` and decodes stderr into `onStderr`.
  - It returns `{ pid, done, kill(timeoutMs = 3000) }`. `done` never rejects. It resolves `{ code, signal, result, killed, spawnError? }` after `close`, so all of stdout has been parsed, and `result` is the last `result` message. A missing binary (ENOENT) resolves with `spawnError` and does not throw. `kill` sends SIGTERM, escalates to SIGKILL after the timeout, and resolves once the process has exited.
- Added `src/lib/process.test.ts` (8 tests, using `bun -e` scripts as fake agents): message parsing, UTF-8 handling, CLAUDECODE removal, exit codes, a missing binary, SIGTERM, and SIGKILL escalation. All 34 tests pass and typecheck passes.
- Notes for useAgent: a failed iteration is `spawnError || (code !== 0 && !result)`, which is the same rule ralph.js uses. Pass `onStderr` text through as `error` log entries. Use `messageToEntries` in `onMessage` and check `hasCompleteSignal(exit.result)` plus `countOpenTasks` after `done`. Call `handle.kill()` on tab close and on quit.
- Caveat: `StreamJsonParser` uses a module-level `TextDecoder` for Uint8Array chunks. Concurrent agents would share its streaming state. `process.ts` avoids this by decoding per process and pushing strings, but the decoder in parser.ts should still be made per-instance.

## 2026-12-05 — useAgent hook

- Added `AgentStatus` and `AgentState` to `src/types.ts`. `AgentState` is an immutable snapshot with these fields: id, prd, status, iteration, maxIterations, costUsd, logs, and reason.
- Added `src/lib/agent.ts` with `AgentRunner`, the iteration loop. It has no React dependency. Its constructor starts the loop, and `finished` resolves when the agent reaches a terminal state.
  - Each iteration logs an `info` marker, spawns the process through `spawnAgentProcess`, and turns stdout into log entries with `messageToEntries`. Stderr is buffered into whole lines and logged as `error` entries. Cost adds up from `result.total_cost_usd`.
  - The agent is marked `complete` only when `hasCompleteSignal(result)` is true and `countOpenTasks(prd) === 0`. If the signal arrives while tasks are still open, or project.md can't be read, it logs an info line and keeps going. The same reasoning as ralph.js applies.
  - A failed iteration (`spawnError`, or a non-zero exit with no result) ends the agent as `error`, with `reason` set. Hitting max iterations ends it as `stopped`.
  - `stop(timeoutMs?)` kills the current child with SIGTERM and then SIGKILL, ends the loop with status `stopped` and reason "Killed by user", and resolves once the agent has finished.
  - Logs are capped at `MAX_LOG_ENTRIES` (5000). Older entries are dropped.
  - Supports `subscribe`/`getState`, and `spawn`/`countOpenTasks` can be injected for tests.
- Added `src/hooks/useAgent.ts`: `useAgent(runner)` wraps `useSyncExternalStore`. Added the `@types/react` dev dependency so typecheck passes.
- Added `src/lib/agent.test.ts` (6 tests, using a fake spawner). All 40 tests pass and typecheck passes.
- Notes for useAgentManager: keep `AgentRunner` instances in state, so a hook isn't called per agent inside a loop. Each tab component calls `useAgent(runner)`. On close or quit, `await runner.stop()`. Total cost is the sum of `runner.getState().costUsd`, and the manager needs to subscribe to every runner to keep it current.

## 2026-12-05 — useAgentManager hook

- Added `src/lib/agentManager.ts` with `AgentManager`, which has no React dependency. It owns the `AgentRunner`s (one per tab) and the active tab, and exposes `subscribe`/`getState`. The immutable `ManagerState` contains `agents` (an `AgentSummary[]` with id, name, status, iteration, maxIterations, costUsd, and `runner`), `activeId`, `activeIndex` (-1 when empty), `totalCostUsd`, and `runningCount`.
  - `spawnAgent(prd)` creates a runner with id `agent-N`, appends it, and focuses it. The same PRD can be spawned more than once.
  - `removeAgent(id)` / `removeActive()` drop the tab right away so the UI stays responsive, then kill the process in the background with `runner.stop()`, which sends SIGTERM and then SIGKILL. The returned promise resolves once the process exits. Focus moves to the next tab, or to the previous one if the closed tab was last.
  - `setActive(id)`, `setActiveIndex(i)`, `nextTab()`/`prevTab()` (wrapping), and `cycle(delta)`.
  - `stopAll()` kills every agent and also waits for kills still pending from closed tabs. Call it before `renderer.destroy()` on quit.
  - The manager subscribes to each runner but only publishes a new snapshot when status, iteration, or cost changes. Log lines don't re-render the App or the tab bar.
- Added `src/hooks/useAgentManager.ts`: `useAgentManager(opts)` creates the manager once and returns `{ manager, state }` through `useSyncExternalStore`. Options are only read on the first render.
- Added `src/lib/agentManager.test.ts` (8 tests, using real `AgentRunner`s with a controllable fake spawner). All 48 tests pass and typecheck passes.
- Notes for App/TabBar/AgentPanel: in App, call `useAgentManager({ maxIterations: iterations, yolobox: useYolobox })`. Render `AgentPanel` for `state.agents[state.activeIndex]` and have it call `useAgent(summary.runner)` to get logs. Give it `key={id}` so it remounts per tab. The TabBar reads `state.agents` (name and status) and `activeIndex`, and its onChange calls `manager.setActiveIndex`. The StatusBar uses the active summary's `iteration`/`maxIterations`, `state.totalCostUsd`, and `runningCount` for the quit confirmation.

## 2026-12-05 — App.tsx root layout

- `src/App.tsx`: `App` calls `useAgentManager({ maxIterations, yolobox, createRunner? })` and renders `AppLayout({ manager, state, prdDir, useYolobox })`. `AppLayout` is the testable part. It has three rows:
  - Tab bar region, 1 row: `[name ●]` for each agent. The active tab is bold and the inactive ones are gray. The status icon and color come from the exported `STATUS_ICON`/`STATUS_COLOR` maps (running/complete green, error red, stopped yellow).
  - Content area, bordered: the empty state ("No agents running. / Press c to spawn a new agent.") or `ActiveAgentRegion`. That region is keyed by agent id and calls `useAgent(runner)`. It is a sticky-bottom `<scrollbox>` that only renders raw text for now.
  - Status bar region, 1 row: "name — Iter i/max", the total cost (`formatCost`), and the key hints.
- Added `src/App.test.tsx` (2 tests, using `@opentui/react/test-utils` `testRender` plus a hanging fake spawner). The tests cover the empty state, tabs, and iteration progress. All 50 tests pass and typecheck passes, and the layout renders in a pty.
- Notes: the three regions are placeholders. Replace them with `TabBar.tsx` (`<tab-select>`), `AgentPanel.tsx`/`LogEntry.tsx`, and `StatusBar.tsx` in their own tasks. Reuse `STATUS_ICON`/`STATUS_COLOR`/`formatCost` from App.tsx, or move them into the component files. There's no keyboard handling yet, so tabs can't be spawned from the UI until the SpawnModal and shortcut tasks land. `manager` is passed to `AppLayout` for those.

## 2026-12-05 — AgentPanel.tsx

- Added `src/components/AgentPanel.tsx`: `AgentPanel({ runner })` calls `useAgent(runner)` and renders a 1-row header (PRD name in bold, colored status label, and ` — reason` when one is set) above a sticky-bottom `<scrollbox>` of log entries. Each entry renders as one or more `<text>` lines with basic per-kind colors: thinking and tool-result dim, tool yellow, errors red, result green (red if `isError`), init/info gray.
- Added `src/lib/format.ts`: `formatLogEntry(entry)` is pure and returns the plain text lines for an entry, mirroring ralph.js output ("[thinking] …", "Claude: …", "tool Name detail", indented tool output with "… (N more lines)", and "Done: N turns, Xs, $Y").
- Moved `STATUS_ICON`/`STATUS_COLOR` into `src/lib/status.ts` and added `STATUS_LABEL`. App.tsx re-exports the first two. App.tsx now renders `<AgentPanel key={active.id} runner={active.runner} />` in place of the placeholder `ActiveAgentRegion`.
- Added `src/lib/format.test.ts` and `src/components/AgentPanel.test.tsx`, which uses a scripted fake spawner that emits init, thinking, text, and tool_use messages. All 52 tests pass and typecheck passes.
- Notes for LogEntry.tsx: replace the `LogLines`/`entryStyle` helpers in AgentPanel with `<LogEntry entry={...} />` and use spans for the mixed styling the PRD asks for (cyan "Claude:" prefix, yellow "tool" label with a bold name and dim detail). `formatLogEntry` can stay as the text source. Entries use index keys. That's fine for now, but logs are trimmed from the front at 5000 entries, so a stable id per entry would avoid re-rendering everything once that cap is hit.

## 2026-12-05 — SpawnModal.tsx

- Added `src/components/SpawnModal.tsx`: `SpawnModal({ prdDir, runningDirs?, onSpawn, onClose, discover?, cwd? })` is an absolute-positioned, centered, rounded-border box (zIndex 100, sized from `useTerminalDimensions`) holding a focused `<select>`. It calls `discoverPrds(prdDir)` on mount, so mount it only while the modal is open and newly added PRDs will show up. The select's built-in bindings cover j/k, Up/Down, and Enter. `onSelect` calls `onSpawn(prd)`, and Escape (through `useKeyboard`) calls `onClose`.
  - PRDs that already have a running agent are listed as `name (running)` and can still be selected. `<select>` can't dim a single row, so they get this suffix in place of dimming.
  - No PRDs: shows "No eligible PRDs found in <prdDir>", and Enter or Escape closes the modal.
  - `prdOptions(prds, runningDirs)` is exported and pure.
- `App.tsx`: `App` owns `modalOpen` state and passes `modalOpen`/`onOpenModal`/`onCloseModal` to `AppLayout`. `AppLayout` renders the modal over the layout and builds `runningDirs` from agents whose status is running. On spawn it calls `manager.spawnAgent(prd)` and then closes the modal.
- Tests: added `src/components/SpawnModal.test.tsx` (5 tests covering listing, j/Down + Enter, Escape, and the empty state) and an App test where the modal is open and Enter spawns a tab. All 58 tests pass and typecheck passes.
- Notes for the keyboard-shortcuts task: nothing opens the modal yet. Bind `c` to `onOpenModal` (passed into AppLayout). While `modalOpen` is true, the global handler must ignore c/x/q/[/] because the modal's select and Escape handler already own the keyboard. In tests, Escape needs about 100ms after `pressEscape()` because of the input parser's escape-sequence timeout.

## 2026-12-05 — StatusBar.tsx

- Added `src/components/StatusBar.tsx`: `StatusBar({ active, totalCostUsd, runningCount })` is a 1-row bar laid out with `justifyContent="space-between"`. The left side shows the active agent's status icon (colored with `STATUS_COLOR`), "name — Iter i/max", the total cost, and "N running" when N > 0. The right side shows the dimmed key hints.
- Pure helpers `formatCost`, `formatProgress`, and `KEY_HINTS` are exported from it. `formatCost` moved out of App.tsx, and App.tsx re-exports it. The placeholder `StatusBarRegion` in App.tsx is gone.
- Added `src/components/StatusBar.test.tsx` (5 tests). All 63 tests pass and typecheck passes.
- Notes: the bar is a single row for now. Stacking it on narrow terminals belongs to the resize and narrow-terminal tasks, which should pass a width from `useTerminalDimensions` into it. `runningCount` is already shown, and the quit-confirmation task can reuse it.

## 2026-12-05 — TabBar.tsx

- Added `src/components/TabBar.tsx`. `TabBar({ agents, activeIndex, onChange, focused?, width? })` wraps OpenTUI's `<tab-select>` and is 2 rows tall: the labels plus an underline under the selected tab. Each label is `name <status icon>` from `STATUS_ICON`, so you get "snackbar ●", "cart-upsell ✓", "broken ✗" or "x ■". Inactive tabs are gray, and the selected tab is white on `#334455`. With no agents it shows a dim "Ralph — no agents".
  - `<tab-select>` only draws plain strings, so the icon can't get its own color inside a tab. The per-status colors only show up in the StatusBar and AgentPanel header.
  - The selection is kept in sync with `activeIndex` through a ref and `setSelectedIndex` in an effect, which covers spawn and close focus changes. `onChange` only fires for user moves, where index !== activeIndex.
  - Navigation comes from the built-in `<tab-select>` bindings: ←/→ and `[`/`]` while it's focused. App passes `focused={!modalOpen}`, so the spawn modal's select gets the keyboard while it's open.
  - Pure helpers: `tabLabel`, `tabOptions` (value = agent id), and `computeTabWidth(labels, width?)`, which fits the longest label + 2 clamped to [10, 32] and shrinks so all tabs fit in `width` when it can. Overflowing tabs scroll with ‹ › arrows, and `drawTextFit` truncates long names.
- `App.tsx`: the placeholder `TabBarRegion` is gone. App renders `<TabBar … onChange={manager.setActiveIndex} width={useTerminalDimensions().width} />`.
- Added `src/components/TabBar.test.tsx` (8 tests: helpers, empty state, icons, `]`/`[`/arrow navigation, prop-driven selection, unfocused ignores keys) and updated the App test's tab assertions. All 71 tests pass and typecheck passes.
- Notes for the keyboard-shortcuts task: `[`/`]`/←/→ already work through the focused tab-select, so a global `useKeyboard` handler shouldn't also handle them, or each press would move two tabs. If something else needs focus later, such as scrolling the scrollbox, move tab switching into the global handler (`manager.prevTab()`/`nextTab()`) and give tab-select `focused={false}`. `<tab-select>` doesn't wrap by default (`wrapSelection` is false). The manager's `nextTab()` does wrap.

## 2026-12-05 — Global keyboard shortcuts

- Added `src/lib/keys.ts`: `globalKeyAction(key, modalOpen)` is pure and maps keys to `"open-modal" | "close-tab" | "quit" | null`. `c` opens the modal, `x` closes the tab, and `q` quits. Ctrl+C always quits, even with the modal open, since the renderer has `exitOnCtrlC: false`. While the modal is open, everything else is ignored. Other Ctrl/Meta/Option combos are ignored too, so Ctrl+C isn't treated as `c`.
- `AppLayout` registers one `useKeyboard` handler. `open-modal` calls `onOpenModal`, `close-tab` calls `manager.removeActive()` (the tab is dropped right away and the process gets SIGTERM, then SIGKILL, in the background), and `quit` calls the new `onQuit` prop.
- `App` implements `onQuit` as `await manager.stopAll()` and then `renderer.destroy()` (from `useRenderer()`). A ref guards against a second quit, and there's no `process.exit()`.
- `[`/`]`/←/→ are still handled only by the focused `<tab-select>`, as the TabBar notes said, and Escape only by the SpawnModal. The global handler deliberately skips them.
- Tests: `src/lib/keys.test.ts` (3) and 3 new App tests covering c/q/Ctrl+C, x closing the active tab, and keys being ignored while the modal is open. All 77 tests pass and typecheck passes. In a pty: `c` opens the modal and `q` restores the terminal.
- Notes for the quit-confirmation task: `q` currently quits right away, even with agents running. Add the confirm step inside `App.quit` (or as a state in AppLayout) when `state.runningCount > 0`, and have the confirm dialog own the keyboard the same way the modal does (extend `globalKeyAction`'s `modalOpen` gate).
- Caveat: in the pty smoke test, the process exited about 3.5s after `renderer.destroy()` had already restored the terminal. No agents were running. I didn't track down what keeps the event loop alive (possibly OpenTUI internals). Look into it if quitting feels sluggish.

## 2026-12-05 — LogEntry.tsx

- Added `src/components/LogEntry.tsx`:
  - `styleLogEntry(entry)` is pure and returns `Segment[][]` (one array of `{ text, fg?, attributes? }` per line). It is derived from `formatLogEntry`, so joining the segments gives exactly the plain-text format.
  - Styling follows the PRD color scheme (`LOG_COLORS`): a bold cyan "Claude:" prefix with white text; a yellow "tool" label, bold tool name and dim detail; thinking dim gray; tool results dim; tool errors and stderr red; the result summary bold green (red when `isError`); init dim cyan; info gray.
  - `<LogEntry entry />` renders each line as a `<text>` with one `<span>` per segment.
- `AgentPanel.tsx` now renders `<LogEntry>`. The old `LogLines`/`entryStyle` helpers are gone.
- Added `src/components/LogEntry.test.tsx` (5 tests: round-trip with formatLogEntry, per-kind styles, and a render). All 82 tests pass and typecheck passes.
- Notes: entries still use index keys. That's fine until the 5000-entry cap starts trimming from the front. Next medium-priority task: the empty state. App already shows one, so that task is probably only a check plus polish (centering).

## 2026-12-05 — Empty state

- Moved the empty state out of App.tsx into `src/components/EmptyState.tsx`. `EmptyState({ prdDir, useYolobox })` is centered on both axes in the content area. It shows a bold "No agents running." line, then "Press c to spawn a new agent." with the `c` in bold cyan, then a blank line and a dim context line from the pure `emptyStateContext()` ("PRDs from prd/backlog", plus " · yolobox sandbox" when that flag is set).
- It shows at startup and again after the last tab is closed (`activeIndex === -1`).
- Added `src/components/EmptyState.test.tsx` (2 tests, including a check that the text is centered horizontally and vertically). The existing App empty-state test still passes. All 84 tests pass and typecheck passes.
- Next medium-priority task: agent status indicators in tabs. TabBar already shows `STATUS_ICON` per tab, so that one is probably mostly verification as well.

## 2026-12-05 — Agent status indicators in tabs

- The tabs already showed `STATUS_ICON`, but `<tab-select>` draws each label in one color, so every icon took on the tab's gray or white text color. The PRD calls for green running/complete, red error, and yellow stopped.
- Added `src/components/StatusTabSelect.ts`: `StatusTabSelectRenderable` extends `TabSelectRenderable` and is registered with `extend()` as `<status-tab-select>`. After `super.renderSelf` runs, it redraws each visible tab's first glyph in `STATUS_COLOR[option.description]` and leaves the background alone. It reads the private `scrollOffset`/`maxVisibleTabs` at runtime, so check this after OpenTUI upgrades. The JSX typing is added by augmenting `@opentui/react/jsx-runtime`'s `JSX.IntrinsicElements` with `TabSelectProps`. The reconciler connects `onChange`/`focused` through `instanceof TabSelectRenderable`, so the subclass behaves the same as the built-in element.
- `tabLabel` is now `"<icon> <name>"` (for example "● snackbar"). With the icon first, `drawTextFit` truncation of long names can't cut it off. TabBar renders `<status-tab-select>`, and `tabOptions` still puts the status in `description`, which is where the renderer reads it from.
- Tests: updated the label assertions in TabBar/App and added 2 TabBar tests. One uses `captureSpans` to check each status's icon color and the tab's name color, and one checks that the icon survives truncation at width 14. All 86 tests pass and typecheck passes.
- Next medium-priority task: resize handling via `useTerminalDimensions`. TabBar and SpawnModal already use it, so what's left is mainly the StatusBar stacking or truncating on narrow widths.

## 2026-12-05 — Terminal resize handling

- TabBar and SpawnModal already re-layout from `useTerminalDimensions`. The StatusBar was the remaining fixed-width piece, so App now passes `width` into it too.
- `src/components/StatusBar.tsx`: new pure helpers `statusInfoText(active, cost, running)` (the plain left-hand text) and `statusBarLayout(infoText, width?)`. If info + gap + `KEY_HINTS` + padding fits, the bar stays one row. Otherwise it stacks to 2 rows (info, then hints), and below `KEY_HINTS.length + 2` columns it uses `SHORT_KEY_HINTS` ("c new x close [] tabs q quit"). No width means one row. Both text rows use `wrapMode="none"` and the bar has `flexShrink={0}` so the content area gives up the row, not the bar.
- Tests: 2 helper tests and 2 render tests in StatusBar.test.tsx, plus an App test that calls `setup.resize()` 100→50→100 columns and checks the bar stacks and unstacks live. All 91 tests pass and typecheck passes.
- Notes: the info row itself still clips on very narrow terminals rather than truncating the PRD name; the "Truncate long tab names for narrow terminals" task can add name truncation there too. Next medium-priority task: quit confirmation when agents are running.

## 2026-12-05 — Quit confirmation

- Added `src/components/QuitConfirm.tsx`: a centered, rounded, amber-bordered overlay (zIndex 110) that says "N agent(s) still running. Quit and stop them? (y/n)". The pure `quitConfirmAction(key)` maps y/q/Enter to confirm and n/Escape to cancel, and `quitConfirmMessage(n)` handles the plural. It owns the keyboard through its own `useKeyboard`.
- `App.tsx`: `App` now holds `confirmQuitOpen` state. `q`/Ctrl+C call `requestQuit`, which quits right away when `manager.getState().runningCount === 0` and otherwise closes the spawn modal and opens the dialog. Ctrl+C while the dialog is open quits without asking again. Confirming runs the existing `quit` (`manager.stopAll()` then `renderer.destroy()`). Cancelling just hides the dialog.
- `AppLayout` takes `confirmQuitOpen`/`onConfirmQuit`/`onCancelQuit`. A combined `overlayOpen` (modal or dialog) gates `globalKeyAction` and the tab-select's `focused`, so c/x/q/[/] do nothing while the dialog is up. The spawn modal is never rendered at the same time as the dialog.
- Tests: `src/components/QuitConfirm.test.tsx` (4) and 5 full-`App` tests in App.test.tsx. They spawn a hanging agent through the real modal and cover: q with no agents quits right away, q asks and n cancels (the agent keeps running and c is blocked), Escape cancels and y stops the agent and destroys the renderer, a double Ctrl+C, and Ctrl+C swapping the spawn modal for the dialog. All 100 tests pass and typecheck passes.
- Gotcha: `testRender` passes its options through to `createTestRenderer`, whose `exitOnCtrlC` defaults to true. Ctrl+C tests against the full App need `exitOnCtrlC: false`, or the renderer destroys itself before the app sees the key.
- If every agent finishes while the dialog is open, it stays up and shows "0 agents are still running." That's harmless, but it could auto-close. Next medium-priority task: the yolobox pre-flight check in `index.tsx`.

## 2026-12-05 — yolobox pre-flight check

- Added `src/lib/preflight.ts`: `preflight(options, which = Bun.which)` is pure apart from the injectable lookup. It returns an error message when `--yolobox` is set and `yolobox` isn't on PATH, and `null` otherwise. Without `--yolobox` it doesn't look anything up.
- `src/index.tsx` runs it after arg parsing and `--help`, before `createCliRenderer`. On failure it prints `ralph: <message>` to stderr and sets `process.exitCode = 1`, so the TUI never starts and there's no `process.exit()`.
- Added `src/lib/preflight.test.ts` (4 tests). All 104 tests pass and typecheck passes. Verified by hand: `PATH=/usr/bin:/bin bun run src/index.tsx --yolobox` prints the error and exits 1.
- Notes: `claude` itself isn't checked up front. A missing `claude` still surfaces per agent as a `spawnError` (the tab goes to error). It could be added here later if wanted. Next medium-priority task: the `package.json` bin field.

## 2026-12-05 — package.json bin field

- `ralph-cli/package.json`: added `"bin": { "ralph": "./src/index.tsx" }`. Bun runs the TSX entry directly through its `#!/usr/bin/env bun` shebang, and the file is already executable. Removed `"private": true` so `bun install -g ralph-cli` can work once the package is published. Added a `files` whitelist (src without tests, tsconfig.json, bunfig.toml, README.md). `bun pm pack --dry-run` packs 28 files and no tests.
- Added `src/package.test.ts` (3 tests): the bin mapping, that the entry is executable with the bun shebang, and that `files`/private are set. All 107 tests pass and typecheck passes.
- Checked by hand: `bun link` in `ralph-cli/` creates `~/.bun/bin/ralph`. From `/tmp`, `ralph --help` prints the usage and `ralph --bogus` exits 1. I unlinked afterwards. README now has a global-install section.
- Notes for the build/install-cli script task: `bun link` already gives a working global install with no build step. An `install-cli` script can just wrap `bun link`. A `build` script could run `bun build src/index.tsx --target bun --outdir dist` (`dist` is gitignored). If bin is pointed at a dist bundle, check that OpenTUI's native/FFI assets still resolve from the bundle. `~/.bun/bin` has to be on PATH. `bun pm bin -g` fails here with "No package.json was found for directory ~/.bun/install/global", so don't depend on it in scripts.

## 2026-12-05 — build and install-cli scripts

- `ralph-cli/package.json` scripts:
  - `build` runs `bun build src/index.tsx --compile --outfile dist/ralph`. It produces a standalone executable for the current platform (about 118 MB) with the Bun runtime and OpenTUI's native lib embedded, so it needs neither Bun nor node_modules at runtime. A plain `bun build --target bun` bundle fails because OpenTUI dynamically imports every platform package (`@opentui/core-win32-arm64` and so on). `--compile` works without any `--external` flags.
  - `install-cli` runs `bun run build && bun scripts/install-cli.ts`.
  - Also added `test` (`bun test`).
- Added `scripts/install-cli.ts`. `installDir(env)` picks `$RALPH_INSTALL_DIR`, then `$BUN_INSTALL/bin`, then `~/.bun/bin`. `installBinary(src, dir)` creates the dir, unlinks any existing `ralph` before copying (a `bun link` symlink points at `src/index.tsx`, and a plain copy would overwrite the source), and sets mode 755. It prints a note when the dir isn't on PATH, sets `process.exitCode = 1` on failure, and never calls `process.exit()`.
- Tests: `scripts/install-cli.test.ts` (4 tests, including the symlink case) and 2 script assertions in `src/package.test.ts`. All 113 tests pass and typecheck passes. Checked by hand: `RALPH_INSTALL_DIR=/tmp/ralphbin bun run install-cli`, then from /tmp `ralph --help` works and `--bogus` exits 1. The compiled binary also renders the empty-state TUI in a pty from an unrelated directory.
- README documents both scripts. `scripts/` isn't in the `files` whitelist because it's for dev only.
- Next: the low-priority tasks. Auto-scroll is probably already handled, since AgentPanel's scrollbox is sticky-bottom, so check that first. `--help` already exists and only needs to be checked off.

## 2026-12-05 — Auto-scroll to newest log output

- AgentPanel's `<scrollbox>` already had `stickyScroll stickyStart="bottom"`, so no code change was needed. OpenTUI keeps the view pinned to the bottom as content grows. If the user scrolls up (mouse wheel), it stops following until they scroll back to the bottom.
- Added a test in `src/components/AgentPanel.test.tsx` that renders 30 lines into a 10-row panel and checks that the newest line is visible and the oldest isn't. It then pushes 15 more lines after mount and checks that the view followed them. With the sticky props removed, the test fails. All 114 tests pass and typecheck passes.
- Notes: the scrollbox is never focused, so there's no keyboard scrolling. If that's wanted, it would compete with the tab-select for focus (see the TabBar notes). Next low-priority task: truncating long tab names on narrow terminals. `computeTabWidth` plus `drawTextFit` already truncate tab labels, so what's mainly left is the StatusBar info row, which still clips.

## 2026-12-05 — Truncate long tab names for narrow terminals

- Tab labels already truncate: `computeTabWidth` shrinks tabs to fit the width, and `drawTextFit` cuts the label. The icon comes first, so it survives the cut (there's a TabBar test for that). The piece that was left was the StatusBar info row, which clipped from the right on narrow terminals. That hid the iteration and cost.
- `src/components/StatusBar.tsx`: new pure helpers `truncateText(text, max)` (adds an ellipsis "…" when it cuts) and `fitStatusName(active, cost, running, width?)`. In stacked mode the info row gets the full width. If it still doesn't fit, only the PRD name is shortened, never below 4 columns, so "— Iter i/max | $cost | N running" stays visible. Single-row mode always shows the full name, because it only applies when everything fits. `formatProgress` and `statusInfoText` take an optional `name` override.
- Tests: 4 helper tests and 1 render test in StatusBar.test.tsx. I updated the App resize test, which now expects "● snackbar-webs… — Iter 1/30 | $0.00 | 1 running" at 50 columns. All 119 tests pass and typecheck passes.
- Notes: the AgentPanel header (name + status + reason) still clips on very narrow terminals. It could reuse `truncateText` if that ever matters. Next low-priority task: total cost aggregation in the status bar. `state.totalCostUsd` is already summed by the manager and shown, so that one is probably just a check.

## 2026-12-05 — Total cost aggregation in the status bar

- The manager already summed `costUsd` over open tabs into `state.totalCostUsd`, and the StatusBar showed it. The gap: closing a tab (`x`) dropped that agent's spend, so the "total" went down even though the money was already spent.
- `src/lib/agentManager.ts`: added a private `closedCostUsd` accumulator. `removeAgent` adds the runner's cost at close time, and after `runner.stop()` resolves it also adds any cost from a `result` that landed between SIGTERM and exit (then republishes). `totalCostUsd` is now open-tab cost plus `closedCostUsd`, so it covers the whole session.
- Added an agentManager test: two agents finish ($0.25 + $0.50), both tabs are closed one at a time, and the total stays at $0.75. All 120 tests pass and typecheck passes.
- Notes: cost only increases when an iteration's `result` message arrives (`total_cost_usd`), so a killed in-flight iteration adds nothing. Next low-priority task: `--help`. It already exists in `src/lib/args.ts`/`index.tsx` with tests, so it probably only needs a check and the box ticked.

## 2026-12-05 — `--help` flag

- `--help`/`-h` already parsed and printed a short usage. To finish the task, `USAGE` moved from `index.tsx` into `src/lib/args.ts` as an export, so tests can reach it. It now has a one-line description, the flags (defaults come from `DEFAULT_ITERATIONS`/`DEFAULT_PRD_DIR`, so they can't drift), what counts as a PRD, when an agent stops, the keyboard shortcuts, and examples. It avoids the literal completion tag.
- `index.tsx` imports it. The behaviour is unchanged: help goes to stdout with exit 0 and no renderer, and a bad flag prints the error plus usage to stderr with exit 1. Preflight is skipped for `--help`.
- Tests: 3 new tests in `src/lib/args.test.ts`. They check that every flag and default is documented, that the keys are listed, and an end-to-end check that `bun src/index.tsx --help` and `-h` print exactly `USAGE` and exit 0. All 123 tests pass and typecheck passes.
- Next low-priority task: polish border styles and the color theme for visual consistency.

## 2026-12-05 — Border and color theme polish

- Added `src/lib/theme.ts` as the one place colors and borders are defined. `COLORS` holds accent (cyan `#22d3ee`), text, muted, border, success, warning, error, background, surface, selection and onAccent. `BORDER_STYLE` is `"rounded"`.
- Every component now reads from it. Before this, the code mixed `#00ffff`/`#00AAFF`/`#22d3ee` for cyan and `#FFAA00`/`#eab308` for amber, and the content frame used a `single` border while the modals were rounded. Now:
  - The content area is a rounded frame in `COLORS.border`. The spawn modal is rounded in accent and the quit dialog is rounded in warning, both on `COLORS.surface`.
  - `STATUS_COLOR` and `LOG_COLORS` are built from `COLORS`, so tab icons, the status bar, the panel header and log lines all use the same green, red and amber.
  - Hints and secondary text use `fg={COLORS.muted}` in place of a mix of `DIM` and `#888888`. The selected tab background is now `COLORS.selection` (`#1e3a4a`, a teal that goes with the accent). The quit dialog's warning line is bold.
  - Removed `TextAttributes` imports that were no longer used.
- Added `src/lib/theme.test.ts` (3 tests): palette values are valid hex, status colors come from the palette, and a source scan fails if any non-test file outside theme.ts hardcodes a hex color or a literal `borderStyle="…"`. All 126 tests pass and typecheck passes. In a pty smoke test the main frame and the spawn modal both draw rounded corners.
- Next: the last task, a CLAUDE.md with a project description.

## 2026-12-05 — CLAUDE.md

- Added `ralph-cli/CLAUDE.md`. It covers what the project is (a multi-agent replacement for ralph.js, and how it runs claude or yolobox per tab), the stack, the dev commands (dev/test/typecheck/build/install-cli/link), and a map of `src/` (entry, App/AppLayout, components, hooks, the React-free `lib/` modules, and `scripts/`). It also lists the conventions and gotchas collected in this log: no `process.exit()`, pure and injectable lib code, colors only from `theme.ts` (enforced by a test), the strict completion rule, keyboard ownership between tab-select, overlays and the global handler, the private fields `StatusTabSelect` depends on, test-utils tips, and why the build uses `--compile`.
- It points to the PRD and this progress log for the full spec and history. It doesn't contain the literal completion tag. `CLAUDE.md` isn't in the package `files` whitelist, so it isn't published.
- All 126 tests pass and typecheck passes. This was the last open task, so every task in the PRD is now checked off.
