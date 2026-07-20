import { describe, expect, it } from "vitest";
import { buildSamplePuzzle } from "../examples/sample-puzzle.js";
import { validatePuzzle } from "../src/validate.js";
import { solve } from "../src/solver.js";

function regionSetOf(regions: readonly { cells: readonly number[] }[]): Set<string> {
  return new Set(regions.map((r) => [...r.cells].sort((a, b) => a - b).join(",")));
}

describe("buildSamplePuzzle", () => {
  it("produces a fully valid solution", () => {
    const puzzle = buildSamplePuzzle();
    const result = validatePuzzle(puzzle.solution, puzzle.rules);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("is deterministic for a given seed", () => {
    const a = buildSamplePuzzle(42);
    const b = buildSamplePuzzle(42);
    expect(regionSetOf(a.solutionRegions)).toEqual(regionSetOf(b.solutionRegions));
    expect(a.fixedEdges).toEqual(b.fixedEdges);
  });

  it("hides at least one edge instead of revealing the whole solution", () => {
    const puzzle = buildSamplePuzzle();
    let totalEdges = 0;
    for (const cell of puzzle.solution.allCellIds()) {
      for (const neighbor of puzzle.solution.neighbors(cell)) {
        if (cell < neighbor) totalEdges++;
      }
    }
    expect(puzzle.fixedEdges.length).toBeLessThan(totalEdges);
  });

  it("the givens alone force exactly one solution, and it is the intended one", () => {
    const puzzle = buildSamplePuzzle();
    const solutions = solve(puzzle.player, puzzle.rules, { limit: 2 });
    expect(solutions).toHaveLength(1);
    expect(regionSetOf(solutions[0]!)).toEqual(regionSetOf(puzzle.solutionRegions));
  });
});
