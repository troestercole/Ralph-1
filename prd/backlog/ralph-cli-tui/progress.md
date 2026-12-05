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
