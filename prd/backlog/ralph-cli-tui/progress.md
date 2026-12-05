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
