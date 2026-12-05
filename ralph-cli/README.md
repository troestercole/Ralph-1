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

To typecheck:

```bash
bun run typecheck
```

Scaffolded with `bunx create-tui@latest -t react`.
