import { describe, expect, it } from "vitest";
import { FULL_CATALOG, SHAPES_BY_SIZE } from "../src/fullCatalog.js";
import { generateFreePolyominoes } from "../src/polyomino.js";
import { buildCatalog, canonicalKey } from "../src/shapes.js";

describe("SHAPES_BY_SIZE", () => {
  it("has the right count of free polyominoes per size (1..5)", () => {
    for (const size of [1, 2, 3, 4, 5]) {
      expect(SHAPES_BY_SIZE[size]).toHaveLength(generateFreePolyominoes(size).length);
    }
  });

  it("every hand-named shape's canonical key matches one of the auto-generated free polyominoes of the same size", () => {
    for (const size of [1, 2, 3, 4, 5]) {
      const generatedKeys = new Set(generateFreePolyominoes(size).map((cells) => canonicalKey(cells)));
      for (const shape of SHAPES_BY_SIZE[size]!) {
        expect(shape.cells).toHaveLength(size);
        expect(generatedKeys.has(canonicalKey(shape.cells))).toBe(true);
      }
    }
  });

  it("every named shape within a size is distinct (no duplicates under rotation/reflection)", () => {
    for (const size of [1, 2, 3, 4, 5]) {
      const keys = SHAPES_BY_SIZE[size]!.map((s) => canonicalKey(s.cells));
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe("FULL_CATALOG", () => {
  it("has 21 shapes total (1+1+2+5+12) and builds a valid catalog", () => {
    expect(FULL_CATALOG).toHaveLength(21);
    expect(() => buildCatalog(FULL_CATALOG)).not.toThrow();
  });

  it("has no duplicate names", () => {
    const names = FULL_CATALOG.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
