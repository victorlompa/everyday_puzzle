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

describe("solve - symbols rule", () => {
  it("finds every valid free-form partition into regions with exactly one of each symbol", () => {
    // 3x2 board: cell0=symbolA, cell1=symbolB (top row), cell3=symbolA, cell4=symbolB (bottom row).
    const board = new Board(3, 2);
    const cellSymbols = new Map([
      [0, 0],
      [1, 1],
      [3, 0],
      [4, 1],
    ]);
    const solutions = solve(board, { symbols: { count: 2, cellSymbols } }, { limit: 10 });

    const normalize = (solution: (typeof solutions)[number]) =>
      solution
        .map((r) => [...r.cells].sort((a, b) => a - b).join(","))
        .sort()
        .join("|");
    const keys = new Set(solutions.map(normalize));

    expect(keys).toEqual(
      new Set([
        "0,1|2,3,4,5",
        "0,1,2|3,4,5",
        "0,1,2,5|3,4",
      ]),
    );
  });

  it("never places two of the same symbol in one region", () => {
    const board = new Board(3, 1);
    const cellSymbols = new Map([
      [0, 0],
      [1, 0],
    ]);
    const solutions = solve(board, { symbols: { count: 1, cellSymbols } }, { limit: 10 });
    for (const solution of solutions) {
      for (const region of solution) {
        const symbolsInRegion = region.cells.filter((c) => cellSymbols.has(c));
        expect(symbolsInRegion.length).toBeLessThanOrEqual(1);
      }
    }
  });

  it("respects fixed walls as region boundaries", () => {
    // 3x3 board, cell0 has two possible type-1 partners (cell1 and cell3).
    const cellSymbols = new Map([
      [0, 0],
      [1, 1],
      [3, 1],
      [8, 0],
    ]);
    const withoutWall = solve(new Board(3, 3), { symbols: { count: 2, cellSymbols } }, { limit: 50 });
    expect(withoutWall.some((s) => s.some((r) => r.cells.includes(0) && r.cells.includes(1)))).toBe(true);
    expect(withoutWall.some((s) => s.some((r) => r.cells.includes(0) && r.cells.includes(3)))).toBe(true);

    const withWall = new Board(3, 3);
    withWall.setWall(0, 1, true, true);
    const solutions = solve(withWall, { symbols: { count: 2, cellSymbols } }, { limit: 50 });
    expect(solutions.length).toBeGreaterThan(0);
    expect(solutions.every((s) => s.some((r) => r.cells.includes(0) && r.cells.includes(3)))).toBe(true);
    expect(solutions.some((s) => s.some((r) => r.cells.includes(0) && r.cells.includes(1)))).toBe(false);
  });

  it("rejects combining symbols with a catalog or sizeBounds", () => {
    const board = new Board(2, 2);
    expect(() =>
      solve(board, { symbols: { count: 1, cellSymbols: new Map() }, sizeBounds: { min: 1, max: 4 } }),
    ).toThrow();
  });
});
