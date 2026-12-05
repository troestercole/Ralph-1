## 2026-12-05 — Scaffold Bun + OpenTUI React project

- Ran `bunx create-tui@latest -t react --no-git ralph-cli` (OpenTUI core/react 0.9.13, React 19.3, Bun 1.3.14).
- Restructured: `src/index.tsx` is now the entry point (shebang, `createCliRenderer({ exitOnCtrlC: false })`), root UI moved to `src/App.tsx` (placeholder empty state).
- Added `bunfig.toml`, `start` script, version/description in `package.json`; updated README.
- Verified: `bun run typecheck` passes; TUI renders "No agents running / Press c" in a pty.
- Notes for next tasks: `components/`, `hooks/`, `lib/`, `types.ts` not created yet — add them as each task lands. `bin` field and `--help` are separate tasks.
