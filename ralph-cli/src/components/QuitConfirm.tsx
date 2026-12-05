import { TextAttributes } from "@opentui/core";
import { useKeyboard, useTerminalDimensions } from "@opentui/react";
import type { KeyLike } from "../lib/keys.ts";
import { BORDER_STYLE, COLORS } from "../lib/theme.ts";

export interface QuitConfirmProps {
  /** Number of agents still running (shown in the prompt). */
  runningCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export type QuitConfirmAction = "confirm" | "cancel";

/**
 * Key mapping for the quit dialog. y / Enter / q confirm, n / Escape cancel.
 * Ctrl+C is not handled here: it goes through the global handler, which quits right away.
 */
export function quitConfirmAction(key: KeyLike): QuitConfirmAction | null {
  if (key.ctrl || key.meta || key.option) return null;
  switch (key.name) {
    case "y":
    case "q":
    case "return":
    case "enter":
      return "confirm";
    case "n":
    case "escape":
      return "cancel";
    default:
      return null;
  }
}

export function quitConfirmMessage(runningCount: number): string {
  return runningCount === 1
    ? "1 agent is still running."
    : `${runningCount} agents are still running.`;
}

/** Centered confirmation overlay shown when quitting with running agents. Owns the keyboard while open. */
export function QuitConfirm({ runningCount, onConfirm, onCancel }: QuitConfirmProps) {
  const { width, height } = useTerminalDimensions();
  useKeyboard((key) => {
    const action = quitConfirmAction(key);
    if (action === "confirm") onConfirm();
    else if (action === "cancel") onCancel();
  });

  const boxWidth = Math.max(20, Math.min(50, width - 4));
  const boxHeight = 5;
  return (
    <box
      position="absolute"
      left={Math.max(0, Math.floor((width - boxWidth) / 2))}
      top={Math.max(0, Math.floor((height - boxHeight) / 2))}
      width={boxWidth}
      height={boxHeight}
      zIndex={110}
      border
      borderStyle={BORDER_STYLE}
      borderColor={COLORS.warning}
      backgroundColor={COLORS.surface}
      title=" Quit ralph? "
      titleAlignment="center"
      flexDirection="column"
      paddingLeft={1}
      paddingRight={1}
    >
      <text fg={COLORS.warning} attributes={TextAttributes.BOLD}>{quitConfirmMessage(runningCount)}</text>
      <text fg={COLORS.text}>Quit and stop them? (y/n)</text>
      <text fg={COLORS.muted}>y/Enter quit · n/Esc cancel</text>
    </box>
  );
}
