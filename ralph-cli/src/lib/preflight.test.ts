import { describe, expect, test } from "bun:test";
import { preflight, YOLOBOX_MISSING } from "./preflight.ts";

describe("preflight", () => {
  test("skips the yolobox lookup when --yolobox is not set", () => {
    const looked: string[] = [];
    expect(preflight({ yolobox: false }, (b) => (looked.push(b), null))).toBeNull();
    expect(looked).toEqual([]);
  });

  test("passes when yolobox is on PATH", () => {
    expect(preflight({ yolobox: true }, (b) => (b === "yolobox" ? "/usr/local/bin/yolobox" : null))).toBeNull();
  });

  test("errors when yolobox is missing", () => {
    expect(preflight({ yolobox: true }, () => null)).toBe(YOLOBOX_MISSING);
  });

  test("default lookup uses PATH", () => {
    expect(preflight({ yolobox: true }, (b) => Bun.which(b === "yolobox" ? "definitely-not-a-binary-xyz" : b))).toBe(
      YOLOBOX_MISSING,
    );
  });
});
