# Ralph TUI CLI

## Overview

Rewrite the current `ralph.js` Node.js script as a modern terminal UI application using Bun and OpenTUI (React reconciler). The new CLI provides a multi-tab interface where each tab represents a running AI agent working on a PRD. Users can spawn multiple concurrent agents, monitor their progress in real-time, and manage them from a single dashboard.

## Goals

- Replace the single-agent `ralph.js` with a multi-agent TUI that supports concurrent PRD execution
- Provide a polished terminal experience with tab navigation, real-time streaming output, and keyboard-driven controls
- Support both direct `claude` execution and sandboxed `yolobox` execution
- Distribute as a globally-installable Bun CLI package

## User Stories

- As a developer, I want to press `c` to spawn a new agent on a PRD so that I can quickly kick off work
- As a developer, I want to see real-time streaming output from each agent in its own tab so that I can monitor progress
- As a developer, I want to switch between tabs to check on multiple running agents
- As a developer, I want to run agents inside yolobox for sandboxed execution when working on risky changes
- As a developer, I want to install ralph globally and run it from any project directory

## Requirements

### Functional Requirements

1. **Tab Bar**: A horizontal tab bar at the top of the screen. Each tab shows the PRD name and agent status (running/complete/error). Navigate between tabs with left/right arrow keys or `[`/`]`. The tab bar should use the OpenTUI `<tab-select>` component.

2. **Spawn Modal (`c` key)**: Pressing `c` opens a modal overlay listing all eligible PRDs from the configured PRD directory (`--prd-dir`, defaults to `prd/backlog/`). Eligible = directories containing a `project.md`. The modal uses a `<select>` component for PRD selection. Pressing Enter spawns a new agent tab for the selected PRD. Pressing Escape closes the modal without action.

3. **Agent Execution**: Each spawned agent runs as a child process executing either:
   - **Default**: `claude -p "<prompt>" --output-format stream-json --verbose`
   - **With `--yolobox`**: `yolobox claude --claude-config --git-config -- -p "<prompt>" --output-format stream-json --verbose`

4. **Streaming Output Panel**: The main content area for each tab is a scrollable log (`<scrollbox>`) showing parsed stream-json messages:
   - **System init**: Session ID, model name, and tool count displayed as a header when the agent connects
   - **Thinking blocks**: Dimmed, truncated preview (first 200 chars)
   - **Text responses**: Highlighted with a "Claude:" prefix
   - **Tool calls**: Tool name in bold + relevant detail (file path, command, pattern, etc.)
   - **Tool results**: Stdout preview (first 5 lines), errors in red
   - **Result summary**: Turn count, duration, cost

5. **Iteration Loop**: Each agent runs up to `--iterations` iterations (default 30). An iteration completes when the claude process exits. If the output contains `<promise>COMPLETE</promise>`, the agent stops early and the tab shows a "Complete" status. The prompt for each iteration is built from the PRD's `project.md` and `progress.md` (same as current `buildPrompt` logic).

6. **Status Bar**: A bottom bar showing:
   - Current tab name and iteration progress (e.g., "snackbar-webshop — Iteration 3/30")
   - Total cost across all agents
   - Keyboard hints: `c` new | `x` close | `[`/`]` tabs | `q` quit

7. **Agent Lifecycle**:
   - Running: green indicator
   - Complete (all tasks done): green checkmark
   - Error: red indicator
   - Stopped (max iterations reached): yellow indicator
   - Completed/stopped/errored tabs stay open for log review

8. **Close Tab (`x` key)**: Pressing `x` closes the active tab. If the agent is still running, kill the child process (SIGTERM, then SIGKILL after timeout) before closing. Focus moves to the next tab, or previous if it was the last tab.

9. **Quit**: Pressing `q` (when modal is not open) prompts to confirm if agents are running, then exits cleanly via `renderer.destroy()`.

### Non-Functional Requirements

- Runtime: Bun (not Node.js)
- Framework: OpenTUI with `@opentui/react` reconciler
- Must never call `process.exit()` directly — always use `renderer.destroy()`
- Terminal cleanup on exit (no leftover raw mode / alternate screen artifacts)
- Responsive to terminal resizing via `useTerminalDimensions`

## Technical Approach

### Project Setup

```bash
bunx create-tui@latest -t react ralph-cli
```

Then restructure to match the CLI distribution needs.

### Package Structure

```
ralph-cli/
├── src/
│   ├── index.tsx              # Entry point — CLI arg parsing, renderer setup
│   ├── App.tsx                # Root component — layout, tab bar, modal, status bar
│   ├── components/
│   │   ├── TabBar.tsx         # Tab bar wrapper around <tab-select>
│   │   ├── AgentPanel.tsx     # Streaming output panel for a single agent
│   │   ├── SpawnModal.tsx     # PRD selection modal overlay
│   │   ├── StatusBar.tsx      # Bottom status bar
│   │   └── LogEntry.tsx       # Individual log line (thinking/text/tool/result)
│   ├── hooks/
│   │   ├── useAgent.ts        # Manages a single agent child process + state
│   │   └── useAgentManager.ts # Manages collection of agents, active tab
│   ├── lib/
│   │   ├── discover.ts        # PRD discovery (reads prd/backlog/)
│   │   ├── prompt.ts          # Prompt builder (from project.md / progress.md)
│   │   ├── parser.ts          # Stream-json message parser
│   │   └── process.ts         # Child process spawning (claude vs yolobox)
│   └── types.ts               # Shared types (AgentState, LogMessage, etc.)
├── package.json
├── tsconfig.json
└── bunfig.toml
```

### Key Components

#### `App.tsx` — Root Layout

```
┌─────────────────────────────────────────────────┐
│ [snackbar-webshop ●] [cart-upsell ✓] [+]        │  ← TabBar
├─────────────────────────────────────────────────┤
│                                                 │
│  [thinking] Analyzing the project.md to find... │
│  tool Read prd/backlog/snackbar/project.md      │  ← AgentPanel
│    1: # Snackbar Webshop                        │     (scrollbox)
│    2: ## Overview                               │
│  Claude: I'll start with the CSS theme task...  │
│  tool Bash npm install tailwindcss              │
│  tool Write src/styles/theme.css                │
│                                                 │
├─────────────────────────────────────────────────┤
│ snackbar-webshop — Iter 3/30 | $0.42 | c new…   │  ← StatusBar
└─────────────────────────────────────────────────┘
```

#### `SpawnModal.tsx` — PRD Picker

Absolute-positioned `<box>` centered on screen with a `<select>` listing discovered PRDs. Each option shows the PRD directory name. Pressing Enter spawns, Escape dismisses.

#### `useAgent.ts` — Agent Hook

Manages the lifecycle of a single agent:

- Spawns the child process (claude or yolobox)
- Parses streaming JSON lines from stdout
- Tracks iteration count, status, cost, log entries
- Handles the COMPLETE signal and max-iterations stop

#### `useAgentManager.ts` — Multi-Agent State

- Maintains array of active agents
- Tracks which tab is currently active
- Provides `spawnAgent(prd)` and `removeAgent(id)` actions

### CLI Entry Point (`src/index.tsx`)

```typescript
#!/usr/bin/env bun

// Parse flags
// --iterations <n>   Number of iterations per agent (default: 30)
// --yolobox          Use yolobox sandbox for execution
// --prd-dir <path>   PRD directory to scan (default: prd/backlog)

const renderer = await createCliRenderer({ exitOnCtrlC: false })
const root = createRoot(renderer)
root.render(<App iterations={iterations} useYolobox={yolobox} />)
```

### package.json (key fields)

```json
{
  "name": "ralph-cli",
  "bin": {
    "ralph": "./src/index.tsx"
  },
  "dependencies": {
    "@opentui/core": "latest",
    "@opentui/react": "latest",
    "react": "^19"
  }
}
```

Global install via: `bun link` (local dev) or `bun install -g ralph-cli` (published).

### Child Process Spawning

**Default mode:**

```typescript
spawn('claude', ['-p', prompt, '--output-format', 'stream-json', '--verbose'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});
```

**Yolobox mode (`--yolobox`):**

```typescript
spawn(
  'yolobox',
  [
    'claude',
    '--claude-config',
    '--git-config',
    '--',
    '-p',
    prompt,
    '--output-format',
    'stream-json',
    '--verbose',
  ],
  {
    stdio: ['ignore', 'pipe', 'pipe'],
  },
);
```

### Stream JSON Parsing

Reuse the existing parsing logic from `ralph.js` — line-buffered JSON parsing of stdout, dispatching messages by `type` field (`system`, `assistant`, `user`, `result`). Extract into `parser.ts` as a reusable transform.

## UI/UX

### Keyboard Shortcuts

| Key           | Context           | Action                       |
| ------------- | ----------------- | ---------------------------- |
| `c`           | Global (no modal) | Open spawn modal             |
| `Escape`      | Modal open        | Close modal                  |
| `Enter`       | Modal open        | Spawn agent for selected PRD |
| `[` / `]`     | Global            | Switch tabs left/right       |
| `j` / `k`     | Modal select      | Navigate PRD list            |
| `Up` / `Down` | Modal select      | Navigate PRD list            |
| `x`           | Global (no modal) | Close/kill active tab        |
| `q`           | Global (no modal) | Quit application             |

### User Flow

1. Run `ralph` (or `ralph --yolobox --iterations 20`) from the project root
2. Empty state: status bar shows hints, "Press c to spawn an agent"
3. Press `c` → modal opens listing eligible PRDs from `prd/backlog/`
4. Navigate to desired PRD, press Enter → tab created, agent starts running
5. Watch real-time streaming output in the agent panel
6. Press `c` again to spawn additional agents in parallel
7. Use `[`/`]` to switch between tabs
8. Agents auto-complete when they output `<promise>COMPLETE</promise>` or hit max iterations
9. Press `q` to quit

### Empty State

When no agents are running, the main area shows a centered message:

```
No agents running.
Press c to spawn a new agent.
```

### Color Scheme

- Thinking: dim/gray
- Claude text: cyan prefix, white text
- Tool calls: yellow "tool" label, bold tool name, dim detail
- Errors: red
- Complete status: green
- Tab active: bold/highlighted
- Tab inactive: dim

## Edge Cases

- **No PRDs in backlog**: Spawn modal shows "No eligible PRDs found" message
- **All PRDs already have running agents**: Show them dimmed in the modal (still selectable — you may want to run the same PRD twice)
- **Agent process crashes**: Set tab status to error, show the stderr output, allow the tab to remain for inspection
- **Terminal too narrow**: Stack status bar info vertically, truncate tab names
- **Ctrl+C**: Handled by `exitOnCtrlC: false` on the renderer — treat like `q` (confirm and exit)
- **yolobox not installed**: When `--yolobox` is passed but the binary isn't found, show an error and exit before rendering the TUI

## Out of Scope

- Agent-to-agent communication or coordination
- Editing PRDs from within the TUI
- Remote/distributed agent execution
- Persisting session state across restarts
- Web-based dashboard alternative

## Dependencies

- **Bun** runtime (>=1.0)
- **@opentui/core** + **@opentui/react** + **react**
- **claude** CLI (Claude Code) installed and authenticated
- **yolobox** CLI (optional, only when `--yolobox` flag is used)

## Implementation Tasks (Prioritized)

### High Priority

- [x] Scaffold Bun + OpenTUI React project with `create-tui`
- [x] Implement CLI arg parsing (`--iterations`, `--yolobox`) in `src/index.tsx`
- [x] Implement PRD discovery (`lib/discover.ts`) — read `--prd-dir` (default `prd/backlog/`) for eligible projects
- [x] Implement prompt builder (`lib/prompt.ts`) — port `buildPrompt` from ralph.js
- [x] Implement stream-json parser (`lib/parser.ts`) — port message parsing from ralph.js
- [x] Implement child process spawner (`lib/process.ts`) — claude and yolobox modes
- [x] Build `useAgent` hook — single agent lifecycle management (stop as Complete only when `hasCompleteSignal(resultMsg)` is true AND `countOpenTasks(prd) === 0`; otherwise keep iterating)
- [x] Build `useAgentManager` hook — multi-agent state with active tab tracking
- [x] Build `App.tsx` root layout — tab bar, content area, status bar
- [x] Build `AgentPanel.tsx` — scrollbox with parsed log entries
- [x] Build `SpawnModal.tsx` — modal overlay with PRD select list
- [ ] Build `StatusBar.tsx` — iteration progress, cost, keyboard hints
- [ ] Build `TabBar.tsx` — tab-select with agent status indicators
- [ ] Wire up global keyboard shortcuts (c, x, q, [, ], Escape)

### Medium Priority

- [ ] Build `LogEntry.tsx` — styled rendering for each message type (thinking, text, tool, result, error)
- [ ] Add empty state when no agents are running
- [ ] Add agent status indicators (running/complete/error/stopped) in tabs
- [ ] Handle terminal resize responsively via `useTerminalDimensions`
- [ ] Add quit confirmation when agents are still running
- [ ] Validate yolobox is installed when `--yolobox` is passed (pre-flight check)
- [ ] Configure `package.json` bin field for global installation
- [ ] Create a build and install-cli script in `package.json`

### Low Priority

- [ ] Auto-scroll to bottom of log when new output arrives
- [ ] Truncate long tab names for narrow terminals
- [ ] Add total cost aggregation across all agents in status bar
- [ ] Add `--help` flag with usage information
- [ ] Polish border styles and color theme for visual consistency
- [ ] Create a CLAUDE.md file with a project description
