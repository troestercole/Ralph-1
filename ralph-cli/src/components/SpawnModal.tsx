import type { SelectOption } from "@opentui/core";
import { useKeyboard, useTerminalDimensions } from "@opentui/react";
import { useMemo } from "react";
import { discoverPrds } from "../lib/discover.ts";
import type { Prd } from "../types.ts";
import { BORDER_STYLE, COLORS } from "../lib/theme.ts";

export interface SpawnModalProps {
  /** PRD directory to scan (resolved against cwd). Scanned on every open so new PRDs show up. */
  prdDir: string;
  /** Dirs of PRDs that already have a running agent — shown marked, but still selectable. */
  runningDirs?: ReadonlySet<string>;
  onSpawn: (prd: Prd) => void;
  onClose: () => void;
  /** Injected for tests. */
  discover?: (prdDir: string) => Prd[];
  cwd?: string;
}

/** Build the `<select>` options. Running PRDs get a "running" marker (the select can't dim single rows). */
export function prdOptions(prds: Prd[], runningDirs: ReadonlySet<string> = new Set()): SelectOption[] {
  return prds.map((prd) => ({
    name: runningDirs.has(prd.dir) ? `${prd.name} (running)` : prd.name,
    description: "",
    value: prd,
  }));
}

/**
 * Centered modal overlay listing eligible PRDs. j/k or Up/Down to move, Enter to spawn, Escape to close.
 * Mount it only while open: the PRD list is read on mount.
 */
export function SpawnModal({ prdDir, runningDirs, onSpawn, onClose, discover, cwd }: SpawnModalProps) {
  const prds = useMemo(() => (discover ? discover(prdDir) : discoverPrds(prdDir, cwd)), [discover, prdDir, cwd]);
  const options = useMemo(() => prdOptions(prds, runningDirs), [prds, runningDirs]);
  const { width, height } = useTerminalDimensions();

  useKeyboard((key) => {
    if (key.name === "escape") {
      onClose();
      return;
    }
    // The select handles Enter itself when there are options; with none, Enter just closes.
    if (prds.length === 0 && (key.name === "return" || key.name === "enter")) onClose();
  });

  const modalWidth = Math.max(20, Math.min(60, width - 4));
  const listHeight = Math.max(1, Math.min(prds.length, height - 8));
  const modalHeight = Math.min(height, (prds.length === 0 ? 1 : listHeight) + 4);

  return (
    <box
      position="absolute"
      left={Math.max(0, Math.floor((width - modalWidth) / 2))}
      top={Math.max(0, Math.floor((height - modalHeight) / 2))}
      width={modalWidth}
      height={modalHeight}
      zIndex={100}
      border
      borderStyle={BORDER_STYLE}
      borderColor={COLORS.accent}
      backgroundColor={COLORS.surface}
      title=" Spawn agent "
      titleAlignment="center"
      flexDirection="column"
      paddingLeft={1}
      paddingRight={1}
    >
      {prds.length === 0 ? (
        <text fg={COLORS.warning}>{`No eligible PRDs found in ${prdDir}`}</text>
      ) : (
        <select
          focused
          options={options}
          height={listHeight}
          flexGrow={1}
          showScrollIndicator
          wrapSelection
          textColor={COLORS.text}
          focusedTextColor={COLORS.text}
          backgroundColor={COLORS.surface}
          focusedBackgroundColor={COLORS.surface}
          selectedBackgroundColor={COLORS.accent}
          selectedTextColor={COLORS.onAccent}
          showDescription={false}
          onSelect={(_i, opt) => {
            if (opt?.value) onSpawn(opt.value as Prd);
          }}
        />
      )}
      <text fg={COLORS.muted}>
        {prds.length === 0 ? "Esc close" : "↑/↓ j/k move · Enter spawn · Esc close"}
      </text>
    </box>
  );
}
