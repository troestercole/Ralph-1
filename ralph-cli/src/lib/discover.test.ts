import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { countOpenTasks, countOpenTasksIn, discoverPrds } from "./discover";

let root: string;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "ralph-discover-"));
  const backlog = join(root, "prd", "backlog");
  for (const name of ["zeta", "alpha", "no-project"]) mkdirSync(join(backlog, name), { recursive: true });
  writeFileSync(join(backlog, "zeta", "project.md"), "# Zeta");
  writeFileSync(join(backlog, "alpha", "project.md"), "# Alpha");
  writeFileSync(join(backlog, "no-project", "notes.md"), "nope");
  writeFileSync(join(backlog, "stray.md"), "not a dir");
  mkdirSync(join(root, "elsewhere"));
  writeFileSync(join(root, "elsewhere", "project.md"), "# Linked");
  symlinkSync(join(root, "elsewhere"), join(backlog, "linked"));
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("discoverPrds", () => {
  test("lists subdirectories with project.md, sorted by name", () => {
    const prds = discoverPrds("prd/backlog", root);
    expect(prds.map((p) => p.name)).toEqual(["alpha", "linked", "zeta"]);
  });

  test("returns absolute paths for project and progress files", () => {
    const [alpha] = discoverPrds("prd/backlog", root);
    expect(alpha).toEqual({
      name: "alpha",
      dir: join(root, "prd", "backlog", "alpha"),
      projectFile: join(root, "prd", "backlog", "alpha", "project.md"),
      progressFile: join(root, "prd", "backlog", "alpha", "progress.md"),
    });
  });

  test("accepts an absolute prd dir", () => {
    expect(discoverPrds(join(root, "prd", "backlog"), "/").length).toBe(3);
  });

  test("returns [] for a missing directory", () => {
    expect(discoverPrds("does/not/exist", root)).toEqual([]);
  });

  test("returns [] when the path is a file", () => {
    expect(discoverPrds("prd/backlog/stray.md", root)).toEqual([]);
  });
});

describe("countOpenTasks", () => {
  test("counts only unchecked checkboxes", () => {
    const md = ["# Tasks", "- [x] done", "- [ ] one", "  - [ ] nested", "* [ ] star", "- [X] also done", "text - [ ] inline"].join("\n");
    expect(countOpenTasksIn(md)).toBe(3);
    expect(countOpenTasksIn("- [x] all done")).toBe(0);
  });

  test("returns -1 when project.md can't be read", () => {
    expect(countOpenTasks({ projectFile: join(tmpdir(), "ralph-missing", "project.md") })).toBe(-1);
  });
});
