# ralph-cli

Multi-agent terminal UI for running Ralph PRD loops, built with Bun + OpenTUI (React).

Requires [Bun](https://bun.sh/) 1.3.14 or later. See the [OpenTUI runtime support documentation](https://opentui.com/docs/getting-started/runtime-support/) for platform requirements.

To install dependencies:

```bash
bun install
```

To run:

```bash
bun dev
```

To install the `ralph` command globally (local dev, runs from this checkout):

```bash
bun link
ralph --help   # needs ~/.bun/bin on your PATH
```

`bun unlink` removes it. Once the package is published, `bun install -g ralph-cli` works the same way.

To build a standalone binary (no Bun or `node_modules` needed at runtime, current platform only):

```bash
bun run build          # -> dist/ralph
bun run install-cli    # build, then copy dist/ralph into ~/.bun/bin
```

`install-cli` installs to `$RALPH_INSTALL_DIR` if set, otherwise `$BUN_INSTALL/bin` (default `~/.bun/bin`).
It replaces a `bun link` symlink there rather than writing through it.
Run `ralph` from the project root that contains `prd/backlog/`.

## Configuration

Put a `.ralph.toml` in the project root to set defaults for any flag. Flags on the command line win.

```toml
iterations = 20
yolobox = false
prd-dir = "prd/backlog"
workspace-mode = "copy-on-write"   # none | worktree | copy-on-write
workspace-dir = "~/.ralph"
```

## Workspaces

By default every agent works in the current directory, so two agents can trip over each other.
With `--workspace-mode` each agent gets its own copy of the repo under `~/.ralph/<repo>-<hash>/<prd>`, on a `ralph/<prd>` branch:

- `worktree`: a `git worktree`. Cheap, but only committed files are there (an uncommitted PRD folder is copied in), so you may need to install dependencies.
- `copy-on-write`: an APFS clone (`cp -c`) on macOS or a reflink copy on Linux. It includes untracked files like `node_modules` and `.env`, and takes almost no extra disk space until files change.

Workspaces are kept after the agent stops and reused next time you spawn the same PRD. Remove them yourself when you're done (`git worktree remove <path>` for worktrees).

To typecheck:

```bash
bun run typecheck
```

Scaffolded with `bunx create-tui@latest -t react`.
