import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";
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

  it("pins the requested number of shapeCells", () => {
    const puzzle = generatePuzzle({
      width: 5,
      height: 3,
      rules: { sizeBounds: { min: 3, max: 4 } },
      random: mulberry32(2),
      shapeCellCount: 2,
    });
    expect(puzzle.shapeCells.size).toBe(2);
    for (const [cell, shapeName] of puzzle.shapeCells) {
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

  it("generates a valid, uniquely-solvable puzzle combining sizeBounds + symbols.count 1 + shapeCells", () => {
    // Seed a symbol assignment the same way gamesetup.ts does: solve the blank board
    // with just the shape rule, then mark 1 cell per found region.
    const shapeRule = { sizeBounds: { min: 3, max: 5 } } as const;
    const seedRandom = mulberry32(4);
    const [seedSolution] = solve(new Board(5, 4), shapeRule, { limit: 1, random: seedRandom });
    const cellSymbols = new Map<number, number>();
    for (const region of seedSolution!) cellSymbols.set(region.cells[0]!, 0);

    const puzzle = generatePuzzle({
      width: 5,
      height: 4,
      rules: { ...shapeRule, symbols: { count: 1, cellSymbols } },
      random: mulberry32(4),
      shapeCellCount: 1,
    });

    expect(validatePuzzle(puzzle.solution, puzzle.rules).valid).toBe(true);
    expect(solve(puzzle.player, puzzle.rules, { limit: 2 })).toHaveLength(1);
    for (const region of puzzle.solutionRegions) {
      const symbolsInRegion = region.cells.filter((c) => puzzle.rules.symbols!.cellSymbols.has(c));
      expect(symbolsInRegion).toHaveLength(1);
    }
    expect(puzzle.shapeCells.size).toBe(1);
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
