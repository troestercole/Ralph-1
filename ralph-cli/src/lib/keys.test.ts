import { describe, expect, test } from "bun:test";
import { globalKeyAction } from "./keys.ts";

describe("globalKeyAction", () => {
  test("maps c/x/q when the modal is closed", () => {
    expect(globalKeyAction({ name: "c" }, false)).toBe("open-modal");
    expect(globalKeyAction({ name: "x" }, false)).toBe("close-tab");
    expect(globalKeyAction({ name: "q" }, false)).toBe("quit");
    expect(globalKeyAction({ name: "z" }, false)).toBeNull();
    expect(globalKeyAction({ name: "[" }, false)).toBeNull();
  });

  test("ignores shortcuts while the modal is open, except Ctrl+C", () => {
    for (const name of ["c", "x", "q", "escape"]) expect(globalKeyAction({ name }, true)).toBeNull();
    expect(globalKeyAction({ name: "c", ctrl: true }, true)).toBe("quit");
  });

  test("Ctrl+C quits; other modified keys are ignored", () => {
    expect(globalKeyAction({ name: "c", ctrl: true }, false)).toBe("quit");
    expect(globalKeyAction({ name: "x", ctrl: true }, false)).toBeNull();
    expect(globalKeyAction({ name: "q", meta: true }, false)).toBeNull();
  });
});
