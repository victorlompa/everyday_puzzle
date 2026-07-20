import { describe, expect, it } from "vitest";
import { generateFreePolyominoes, sizeRangeCatalog } from "../src/polyomino.js";

describe("generateFreePolyominoes", () => {
  it("matches the known free polyomino counts (OEIS A000105)", () => {
    const knownCounts = [1, 1, 2, 5, 12];
    knownCounts.forEach((expectedCount, index) => {
      const size = index + 1;
      expect(generateFreePolyominoes(size)).toHaveLength(expectedCount);
    });
  });

  it("every generated shape has exactly `size` cells", () => {
    for (const shape of generateFreePolyominoes(4)) {
      expect(shape).toHaveLength(4);
    }
  });
});

describe("sizeRangeCatalog", () => {
  it("includes shapes for every size in the range, none outside it", () => {
    const catalog = sizeRangeCatalog(3, 4);
    expect(catalog).toHaveLength(2 + 5);
    for (const shape of catalog) {
      expect([3, 4]).toContain(shape.cells.length);
    }
  });
});
