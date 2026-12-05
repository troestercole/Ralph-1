import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { buildPrompt } from "./prompt";
import type { Prd } from "../types";

const cwd = "/repo";
const dir = join(cwd, "prd/backlog/demo");
const prd: Prd = {
  name: "demo",
  dir,
  projectFile: join(dir, "project.md"),
  progressFile: join(dir, "progress.md"),
};

describe("buildPrompt", () => {
  test("references project and progress files relative to cwd", () => {
    const prompt = buildPrompt(prd, cwd);
    expect(prompt).toContain("highest-priority task in @prd/backlog/demo/project.md");
    expect(prompt).toContain(
      "Append your progress to @prd/backlog/demo/progress.md and check off the completed task in @prd/backlog/demo/project.md.",
    );
  });

  test("includes the completion promise and single-task guideline", () => {
    const prompt = buildPrompt(prd, cwd);
    expect(prompt).toContain("<promise>COMPLETE</promise>");
    expect(prompt).toContain("- Only work on a single task.");
    expect(prompt).toContain("- Commit and push your changes.");
  });

  test("uses ../ paths when the PRD is outside cwd", () => {
    const prompt = buildPrompt(prd, "/repo/sub");
    expect(prompt).toContain("@../prd/backlog/demo/project.md");
  });

  test("matches the ralph.js prompt layout", () => {
    expect(buildPrompt(prd, cwd)).toBe(
      [
        "# Agent instructions",
        "",
        "- Find the highest-priority task in @prd/backlog/demo/project.md and implement it.",
        "- Append your progress to @prd/backlog/demo/progress.md and check off the completed task in @prd/backlog/demo/project.md.",
        "- Commit and push your changes.",
        "",
        "# Guidelines",
        "",
        "- Only work on a single task.",
        "- If every task in the Project is checked off, output <promise>COMPLETE</promise> on a line by itself. Never write that tag anywhere else, not even when quoting it.",
      ].join("\n"),
    );
  });
});
