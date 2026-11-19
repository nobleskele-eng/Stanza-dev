import { describe, expect, it } from "vitest";
import { hashString } from "./hash";

describe("hashString", () => {
  it("is 32-bit FNV-1a (published test values)", () => {
    expect(hashString("")).toBe(0x811c9dc5);
    expect(hashString("a")).toBe(0xe40c292c);
    expect(hashString("foobar")).toBe(0xbf9cf968);
  });

  it("is deterministic and an unsigned 32-bit integer", () => {
    for (const s of ["pilcrow", "bookworm/idle", "夜に駆ける", "x".repeat(200)]) {
      expect(hashString(s)).toBe(hashString(s));
      expect(Number.isInteger(hashString(s))).toBe(true);
      expect(hashString(s)).toBeGreaterThanOrEqual(0);
      expect(hashString(s)).toBeLessThan(2 ** 32);
    }
  });

  it("the boundary between joined parts matters (no accidental collisions from concatenation)", () => {
    expect(hashString("ab\u0000c")).not.toBe(hashString("a\u0000bc"));
  });
});
