import { parseArgs } from "node:util";

export interface CliOptions {
  /** Max iterations per agent. */
  iterations: number;
  /** Run agents inside yolobox instead of calling claude directly. */
  yolobox: boolean;
  /** Directory scanned for PRDs (subdirectories containing project.md). */
  prdDir: string;
  /** Whether --help was requested. */
  help: boolean;
}

export const DEFAULT_ITERATIONS = 30;
export const DEFAULT_PRD_DIR = "prd/backlog";

export type ParseResult = { ok: true; options: CliOptions } | { ok: false; error: string };

/** Parse CLI flags. Pure — never exits the process; callers decide how to report errors. */
export function parseCliArgs(argv: string[]): ParseResult {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        iterations: { type: "string", short: "n" },
        yolobox: { type: "boolean", default: false },
        "prd-dir": { type: "string" },
        help: { type: "boolean", short: "h", default: false },
      },
      strict: true,
      allowPositionals: false,
    }));
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }

  let iterations = DEFAULT_ITERATIONS;
  if (values.iterations !== undefined) {
    const raw = values.iterations.trim();
    const n = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(n) || n < 1) {
      return { ok: false, error: `--iterations must be a positive integer (got "${values.iterations}")` };
    }
    iterations = n;
  }

  const prdDir = values["prd-dir"]?.trim() || DEFAULT_PRD_DIR;

  return {
    ok: true,
    options: { iterations, yolobox: values.yolobox ?? false, prdDir, help: values.help ?? false },
  };
}
