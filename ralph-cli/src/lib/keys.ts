/** Minimal key shape (subset of OpenTUI's KeyEvent) so the mapping stays pure and testable. */
export interface KeyLike {
  name: string;
  ctrl?: boolean;
  meta?: boolean;
  option?: boolean;
}

export type GlobalAction = "open-modal" | "close-tab" | "quit";

/**
 * Map a key press to a global shortcut. Returns null when the key isn't a global shortcut.
 *
 * - Ctrl+C always quits (the renderer runs with `exitOnCtrlC: false`).
 * - While an overlay (spawn modal or quit dialog) is open, nothing else is global: the overlay owns the keyboard.
 * - `[`/`]`/←/→ are not handled here: the focused `<tab-select>` already does tab switching,
 *   and handling them twice would move two tabs per press.
 */
export function globalKeyAction(key: KeyLike, modalOpen: boolean): GlobalAction | null {
  if (key.ctrl && key.name === "c") return "quit";
  if (modalOpen || key.ctrl || key.meta || key.option) return null;
  switch (key.name) {
    case "c":
      return "open-modal";
    case "x":
      return "close-tab";
    case "q":
      return "quit";
    default:
      return null;
  }
}
