import { relative, sep } from "node:path";
import type { Prd } from "../types";

/**
 * Build the agent prompt for a PRD (port of `buildPrompt` from ralph.js).
 * Paths are referenced with `@` relative to `cwd` — the directory the agent runs in —
 * so Claude Code can resolve them. progress.md doesn't need to exist yet; the agent creates it.
 */
export function buildPrompt(prd: Prd, cwd: string = process.cwd()): string {
  const projectRel = toPromptPath(relative(cwd, prd.projectFile));
  const progressRel = toPromptPath(relative(cwd, prd.progressFile));

  return [
    "# Agent instructions",
    "",
    `- Find the highest-priority task in @${projectRel} and implement it.`,
    `- Append your progress to @${progressRel} and check off the completed task in @${projectRel}.`,
    "- Commit and push your changes.",
    "",
    "# Guidelines",
    "",
    "- Only work on a single task.",
    "- If every task in the Project is checked off, output <promise>COMPLETE</promise> on a line by itself. Never write that tag anywhere else, not even when quoting it.",
  ].join("\n");
}

function toPromptPath(path: string): string {
  return sep === "/" ? path : path.split(sep).join("/");
}
