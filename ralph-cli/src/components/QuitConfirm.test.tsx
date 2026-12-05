import { afterEach, describe, expect, mock, test } from "bun:test";
import { act } from "react";
import { testRender } from "@opentui/react/test-utils";
import { QuitConfirm, quitConfirmAction, quitConfirmMessage } from "./QuitConfirm.tsx";

let cleanup: (() => void) | undefined;
afterEach(() => {
  cleanup?.();
  cleanup = undefined;
});

describe("quitConfirmAction", () => {
  test("y/q/Enter confirm, n/Escape cancel, others ignored", () => {
    for (const name of ["y", "q", "return", "enter"]) expect(quitConfirmAction({ name })).toBe("confirm");
    for (const name of ["n", "escape"]) expect(quitConfirmAction({ name })).toBe("cancel");
    expect(quitConfirmAction({ name: "x" })).toBeNull();
    expect(quitConfirmAction({ name: "c", ctrl: true })).toBeNull();
  });

  test("message pluralizes", () => {
    expect(quitConfirmMessage(1)).toBe("1 agent is still running.");
    expect(quitConfirmMessage(3)).toBe("3 agents are still running.");
  });
});

describe("QuitConfirm", () => {
  async function setup() {
    const onConfirm = mock(() => {});
    const onCancel = mock(() => {});
    const s = await testRender(<QuitConfirm runningCount={2} onConfirm={onConfirm} onCancel={onCancel} />, {
      width: 80,
      height: 12,
    });
    cleanup = () => act(() => s.renderer.destroy());
    await s.renderOnce();
    const press = (fn: () => void, ms = 10) =>
      act(async () => {
        fn();
        await Bun.sleep(ms);
      });
    return { ...s, onConfirm, onCancel, press };
  }

  test("renders the prompt", async () => {
    const s = await setup();
    const frame = s.captureCharFrame();
    expect(frame).toContain("Quit ralph?");
    expect(frame).toContain("2 agents are still running.");
    expect(frame).toContain("Quit and stop them? (y/n)");
  });

  test("y confirms, n and Escape cancel", async () => {
    const s = await setup();
    await s.press(() => s.mockInput.pressKey("n"));
    expect(s.onCancel).toHaveBeenCalledTimes(1);
    await s.press(() => s.mockInput.pressEscape(), 120);
    expect(s.onCancel).toHaveBeenCalledTimes(2);
    await s.press(() => s.mockInput.pressKey("y"));
    expect(s.onConfirm).toHaveBeenCalledTimes(1);
  });
});
