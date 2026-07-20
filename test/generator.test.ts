import { describe, expect, it } from "vitest";
import { FULL_CATALOG } from "../src/fullCatalog.js";
import { generatePuzzle } from "../src/generator.js";
import { mulberry32 } from "../src/random.js";
import { solve } from "../src/solver.js";
import { validatePuzzle } from "../src/validate.js";

describe("generatePuzzle", () => {
  it("generates a valid, uniquely-solvable puzzle from a pure size-bounds rule (no hand-picked catalog)", () => {
    const puzzle = generatePuzzle({
      width: 5,
      height: 4,
      rules: { sizeBounds: { min: 3, max: 5 } },
      random: mulberry32(1),
    });

    expect(validatePuzzle(puzzle.solution, puzzle.rules).valid).toBe(true);
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
  });

  it("reveals the requested number of cell hints", () => {
    const puzzle = generatePuzzle({
      width: 5,
      height: 3,
      rules: { sizeBounds: { min: 3, max: 4 } },
      random: mulberry32(2),
      hintCount: 2,
    });
    expect(puzzle.hints.size).toBe(2);
    for (const [cell, shapeName] of puzzle.hints) {
      const region = puzzle.solutionRegions.find((r) => r.cells.includes(cell));
      expect(region?.shapeName).toBe(shapeName);
    }
  });

  it("is deterministic for a given seed and varies across seeds", () => {
    const config = {
      width: 5,
      height: 3,
      rules: { sizeBounds: { min: 3, max: 4 } as const },
    };
    const a1 = generatePuzzle({ ...config, random: mulberry32(10) });
    const a2 = generatePuzzle({ ...config, random: mulberry32(10) });
    const b = generatePuzzle({ ...config, random: mulberry32(11) });

    const cellsKey = (p: typeof a1) =>
      p.solutionRegions
        .map((r) => [...r.cells].sort((x, y) => x - y).join(","))
        .sort()
        .join("|");

    expect(cellsKey(a1)).toEqual(cellsKey(a2));
    expect(cellsKey(a1)).not.toEqual(cellsKey(b));
  });

  it("generates a valid, uniquely-solvable puzzle from a symbols rule", () => {
    // 4x2 board, 2 symbol types: a valid seed partition is {0,1}|{2,3,6,7}|{4,5} - not
    // balanced on purpose, to make sure filler cells (no symbol) are handled.
    const cellSymbols = new Map([
      [0, 0],
      [1, 1],
      [4, 0],
      [5, 1],
    ]);
    const puzzle = generatePuzzle({
      width: 4,
      height: 2,
      rules: { symbols: { count: 2, cellSymbols } },
      random: mulberry32(1),
    });

    expect(validatePuzzle(puzzle.solution, puzzle.rules).valid).toBe(true);
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
    for (const region of puzzle.solutionRegions) {
      const symbolsInRegion = region.cells.filter((c) => cellSymbols.has(c));
      expect(symbolsInRegion).toHaveLength(2);
    }
  });

  it("narrows a hand-picked catalog down to only the shapes actually used in the solution", () => {
    const puzzle = generatePuzzle({
      width: 6,
      height: 4,
      rules: { catalog: FULL_CATALOG },
      random: mulberry32(3),
    });

    const usedShapeNames = new Set(puzzle.solutionRegions.map((r) => r.shapeName));
    const allowedShapeNames = puzzle.rules.catalog!.map((s) => s.name);
    expect(new Set(allowedShapeNames)).toEqual(usedShapeNames);
  });
});
