/**
 * Single source of truth for colors and border styles, so every component
 * draws from the same palette (see PRD "Color Scheme").
 */
export const COLORS = {
  /** Accent: Claude prefix, key highlights, spawn modal frame. */
  accent: "#22d3ee",
  /** Primary foreground text. */
  text: "#ffffff",
  /** Secondary text: hints, inactive tabs, info lines. */
  muted: "#888888",
  /** Frames around passive regions (the content area). */
  border: "#444c56",
  success: "#22c55e",
  warning: "#eab308",
  error: "#ef4444",
  /** Base background behind tabs. */
  background: "#000000",
  /** Raised surfaces: modal and dialog backgrounds. */
  surface: "#111111",
  /** Selected tab background. */
  selection: "#1e3a4a",
  /** Text drawn on an accent-colored background. */
  onAccent: "#000000",
} as const;

/** Every bordered box uses the same corner style. */
export const BORDER_STYLE = "rounded" as const;
