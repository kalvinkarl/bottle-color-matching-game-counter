import { describe, expect, it } from "vitest";
import { colorDistance } from "../../src/features/color-detection/color-distance";
import { rgbToHex } from "../../src/features/color-detection/color-sampler";

describe("color matching", () => {
  it("returns zero for identical colors", () => {
    expect(colorDistance("#22c55e", "#22c55e")).toBe(0);
  });

  it("converts RGB values to hex", () => {
    expect(rgbToHex(34, 197, 94)).toBe("#22c55e");
  });

  it("detects clearly different colors", () => {
    expect(colorDistance("#ef4444", "#3b82f6")).toBeGreaterThan(150);
  });
});
