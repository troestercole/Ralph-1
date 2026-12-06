import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type ConfigDefaults, WORKSPACE_MODES, isWorkspaceMode, parseIterations } from "./args.ts";

export const CONFIG_FILE = ".ralph.toml";

export type ConfigResult = { ok: true; defaults: ConfigDefaults; path: string | null } | { ok: false; error: string };

/** Accepted keys (kebab-case like the flags; snake_case also works) mapped to option names. */
const KEYS: Record<string, keyof ConfigDefaults> = {
  iterations: "iterations",
  yolobox: "yolobox",
  "prd-dir": "prdDir",
  prd_dir: "prdDir",
  "workspace-mode": "workspaceMode",
  workspace_mode: "workspaceMode",
  "workspace-dir": "workspaceDir",
  workspace_dir: "workspaceDir",
};

/**
 * Validate parsed TOML into CLI defaults. Unknown keys and wrong types are errors, so a typo
 * doesn't silently fall back to a default.
 */
export function configFromToml(data: Record<string, unknown>, file = CONFIG_FILE): ConfigResult {
  const defaults: ConfigDefaults = {};
  for (const [key, value] of Object.entries(data)) {
    const name = KEYS[key];
    if (!name) {
      return { ok: false, error: `${file}: unknown key "${key}" (allowed: iterations, yolobox, prd-dir, workspace-mode, workspace-dir)` };
    }
    switch (name) {
      case "iterations": {
        const r = parseIterations(value, `${file}: iterations`);
        if (!r.ok) return r;
        defaults.iterations = r.value;
        break;
      }
      case "yolobox":
        if (typeof value !== "boolean") return { ok: false, error: `${file}: yolobox must be true or false` };
        defaults.yolobox = value;
        break;
      case "workspaceMode":
        if (!isWorkspaceMode(value)) {
          return { ok: false, error: `${file}: ${key} must be one of ${WORKSPACE_MODES.join(", ")} (got ${JSON.stringify(value)})` };
        }
        defaults.workspaceMode = value;
        break;
      case "prdDir":
      case "workspaceDir":
        if (typeof value !== "string" || !value.trim()) return { ok: false, error: `${file}: ${key} must be a non-empty string` };
        defaults[name] = value.trim();
        break;
    }
  }
  return { ok: true, defaults, path: file };
}

/** Load `.ralph.toml` from `cwd`. A missing file is fine (empty defaults); a broken one is an error. */
export function loadConfig(cwd: string = process.cwd()): ConfigResult {
  const path = join(cwd, CONFIG_FILE);
  let text: string;
  try {
    text = readFileSync(path, "utf-8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return { ok: true, defaults: {}, path: null };
    return { ok: false, error: `${CONFIG_FILE}: ${err instanceof Error ? err.message : String(err)}` };
  }
  let data: unknown;
  try {
    data = Bun.TOML.parse(text);
  } catch (err) {
    return { ok: false, error: `${CONFIG_FILE}: invalid TOML: ${err instanceof Error ? err.message : String(err)}` };
  }
  const result = configFromToml(data as Record<string, unknown>);
  return result.ok ? { ...result, path } : result;
}
