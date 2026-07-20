import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";
import { DEFAULT_CATALOG } from "../src/shapes.js";
import { solve } from "../src/solver.js";

describe("solve", () => {
  it("finds the only possible tiling of a blank 2x2 board (a single O piece)", () => {
    const board = new Board(2, 2);
    const solutions = solve(board, { catalog: DEFAULT_CATALOG });
    expect(solutions).toHaveLength(1);
    expect(solutions[0]).toHaveLength(1);
    expect(solutions[0]![0]!.shapeName).toBe("O");
  });

  it("is deterministic by default: repeated calls on an equivalent blank board agree", () => {
    const first = solve(new Board(5, 3), { catalog: DEFAULT_CATALOG }, { limit: 1 });
    const second = solve(new Board(5, 3), { catalog: DEFAULT_CATALOG }, { limit: 1 });
    const normalize = (solution: typeof first) =>
      solution[0]!.map((r) => [...r.cells].sort((a, b) => a - b)).sort((a, b) => a[0]! - b[0]!);
    expect(normalize(first)).toEqual(normalize(second));
  });

  it("respects pre-existing fixed walls as givens", () => {
    const board = new Board(2, 2);
    board.setWall(0, 1, true, true);
    const solutions = solve(board, { catalog: DEFAULT_CATALOG });
    expect(solutions).toHaveLength(0);
  });

  it("finds more than one solution when a blank board admits several valid tilings", () => {
    const board = new Board(6, 3);
    const solutions = solve(board, { catalog: DEFAULT_CATALOG });
    expect(solutions).toHaveLength(2);
  });

  it("a cell hint narrows down which of several valid tilings is kept", () => {
    const board = new Board(7, 1);
    const withoutHint = solve(board, { catalog: DEFAULT_CATALOG });
    expect(withoutHint).toHaveLength(2);

    const withHint = solve(board, { catalog: DEFAULT_CATALOG, hints: new Map([[0, "I4"]]) });
    expect(withHint).toHaveLength(1);
    const regionOfCell0 = withHint[0]!.find((r) => r.cells.includes(0));
    expect(regionOfCell0?.shapeName).toBe("I4");
  });

  it("a cell hint that can never fit eliminates every solution", () => {
    const board = new Board(7, 1);
    const solutions = solve(board, { catalog: DEFAULT_CATALOG, hints: new Map([[0, "O"]]) });
    expect(solutions).toHaveLength(0);
  });

  it("supports a pure size-bounds rule without a hand-picked catalog", () => {
    const board = new Board(4, 1);
    const solutions = solve(board, { sizeBounds: { min: 3, max: 5 } });
    expect(solutions).toHaveLength(1);
    expect(solutions[0]).toHaveLength(1);
  });

  it("shuffles placement order when given a random function, without breaking correctness", () => {
    const board = new Board(6, 3);
    let calls = 0;
    const random = () => {
      calls++;
      return Math.random();
    };
    const solutions = solve(board, { catalog: DEFAULT_CATALOG }, { limit: 1, random });
    expect(solutions).toHaveLength(1);
    expect(calls).toBeGreaterThan(0);
  });
});
