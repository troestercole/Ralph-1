import type { CliOptions } from "./args.ts";

/** Resolves a binary name to its path on PATH, or null when it isn't installed. */
export type Which = (bin: string) => string | null;

export const defaultWhich: Which = (bin) => Bun.which(bin);

export const YOLOBOX_MISSING =
  "--yolobox was passed but the `yolobox` binary was not found on PATH.\n" +
  "Install yolobox, or run without --yolobox to execute claude directly.";

/**
 * Checks that the external binaries the chosen mode needs are installed.
 * Returns an error message, or null when everything is in place.
 * Runs before the renderer starts so the message prints to a normal terminal.
 */
export function preflight(options: Pick<CliOptions, "yolobox">, which: Which = defaultWhich): string | null {
  if (options.yolobox && !which("yolobox")) return YOLOBOX_MISSING;
  return null;
}
