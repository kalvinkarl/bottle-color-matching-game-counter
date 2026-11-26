import { describe, expect, it } from "vitest";
import {
  findNewMismatches,
  isMatch,
} from "../../src/features/game/match-evaluator";
import { colorDistance } from "../../src/features/color-detection/color-distance";

describe("match evaluator", () => {
  it("matches bottle colors regardless of their original slot", () => {
    expect(isMatch("#ef4444", "#ef4444", 30, colorDistance)).toBe(true);
    expect(isMatch("#ef4444", undefined, 30, colorDistance)).toBe(false);
  });

  it("rejects colors outside tolerance", () => {
    expect(isMatch("#ef4444", "#3b82f6", 30, colorDistance)).toBe(false);
  });

  it("counts a color mismatch once until the bottles match again", () => {
    const firstCheck = findNewMismatches(
      ["#3b82f6"],
      ["#ef4444"],
      {},
      30,
      colorDistance,
    );
    expect(firstCheck.newMismatchSlots).toEqual([0]);

    const repeatedCheck = findNewMismatches(
      ["#3b82f6"],
      ["#ef4444"],
      firstCheck.nextMismatches,
      30,
      colorDistance,
    );
    expect(repeatedCheck.newMismatchSlots).toEqual([]);

    const matchedCheck = findNewMismatches(
      ["#ef4444"],
      ["#ef4444"],
      repeatedCheck.nextMismatches,
      30,
      colorDistance,
    );
    const mismatchAgain = findNewMismatches(
      ["#3b82f6"],
      ["#ef4444"],
      matchedCheck.nextMismatches,
      30,
      colorDistance,
    );
    expect(mismatchAgain.newMismatchSlots).toEqual([0]);
  });
});
