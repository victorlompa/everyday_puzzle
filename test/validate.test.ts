import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";
import { DEFAULT_CATALOG } from "../src/shapes.js";
import {
  buildEffectiveBoard,
  evaluateDraft,
  hasWallInsideARegion,
  isPaintComplete,
  validatePuzzle,
} from "../src/validate.js";

describe("validatePuzzle", () => {
  it("accepts a board fully partitioned into two different catalog shapes", () => {
    const board = new Board(7, 1);
    board.setWall(2, 3, true);
    const result = validatePuzzle(board, { catalog: DEFAULT_CATALOG });
    expect(result.valid).toBe(true);
    expect(result.regions.map((r) => r.shapeName).sort()).toEqual(["I3", "I4"]);
    expect(result.regions.every((r) => r.violations.length === 0)).toBe(true);
  });

  it("rejects a region that does not match any catalog shape", () => {
    const board = new Board(5, 1);
    board.setWall(2, 3, true);
    const result = validatePuzzle(board, { catalog: DEFAULT_CATALOG });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it("rejects two identical shapes glued together", () => {
    const board = new Board(2, 3);
    board.setWall(0, 1, true);
    board.setWall(2, 3, true);
    board.setWall(4, 5, true);
    const result = validatePuzzle(board, { catalog: DEFAULT_CATALOG });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("Identical"))).toBe(true);
  });

  it("allows two identical shapes glued together when the rule is disabled", () => {
    const board = new Board(2, 3);
    board.setWall(0, 1, true);
    board.setWall(2, 3, true);
    board.setWall(4, 5, true);
    const result = validatePuzzle(board, {
      catalog: DEFAULT_CATALOG,
      forbidIdenticalAdjacent: false,
    });
    expect(result.valid).toBe(true);
  });

  it("rejects a region whose shapeCells pin does not match its actual shape", () => {
    const board = new Board(7, 1);
    board.setWall(2, 3, true);
    const result = validatePuzzle(board, {
      catalog: DEFAULT_CATALOG,
      shapeCells: new Map([[0, "I4"]]),
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("I4"))).toBe(true);
  });

  it("accepts a region whose shapeCells pin matches its actual shape", () => {
    const board = new Board(7, 1);
    board.setWall(2, 3, true);
    const result = validatePuzzle(board, {
      catalog: DEFAULT_CATALOG,
      shapeCells: new Map([[0, "I3"]]),
    });
    expect(result.valid).toBe(true);
  });
});

describe("evaluateDraft", () => {
  it("is fine while a draft could still become a valid piece", () => {
    const board = new Board(4, 1);
    expect(evaluateDraft(board, [0, 1, 2], { catalog: DEFAULT_CATALOG })).toEqual([]);
  });

  it("flags a draft that already exceeds the largest allowed piece size", () => {
    const board = new Board(5, 1);
    expect(evaluateDraft(board, [0, 1, 2, 3, 4], { catalog: DEFAULT_CATALOG })).not.toEqual([]);
  });

  it("flags a draft touching two cells with conflicting shapeCells pins", () => {
    const board = new Board(3, 1);
    const violations = evaluateDraft(board, [0, 1], {
      catalog: DEFAULT_CATALOG,
      shapeCells: new Map([
        [0, "I3"],
        [1, "O"],
      ]),
    });
    expect(violations.length).toBeGreaterThan(0);
  });

  it("is empty for an empty draft", () => {
    const board = new Board(3, 1);
    expect(evaluateDraft(board, [], { catalog: DEFAULT_CATALOG })).toEqual([]);
  });
});

describe("isPaintComplete / hasWallInsideARegion", () => {
  // 3x2 board, ids: 0 1 2 / 3 4 5. A fixed wall directly separates 0 and 3.
  function boardWithFixedWallAcrossTheMiddle(): Board {
    const board = new Board(3, 2);
    board.setWall(0, 3, true, true);
    return board;
  }

  it("does not flag a coloring that respects the fixed wall (no loop-around)", () => {
    const board = boardWithFixedWallAcrossTheMiddle();
    const cellGroup = new Map([
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 1],
      [4, 1],
      [5, 1],
    ]);
    const effective = buildEffectiveBoard(board, cellGroup);
    expect(hasWallInsideARegion(board, effective)).toBe(false);
  });

  it("flags a coloring where two cells separated by a fixed wall get reconnected by looping around it", () => {
    const board = boardWithFixedWallAcrossTheMiddle();
    // 0 and 3 are painted the same color as 1 and 4 respectively, which - despite the
    // fixed wall directly between 0 and 3 - reconnects them via the 0-1-4-3 detour.
    const cellGroup = new Map([
      [0, 0],
      [1, 0],
      [2, 1],
      [3, 0],
      [4, 0],
      [5, 1],
    ]);
    const effective = buildEffectiveBoard(board, cellGroup);
    expect(hasWallInsideARegion(board, effective)).toBe(true);
  });

  it("treats a fully-colored board matching the true partition as complete without sealing any walls", () => {
    const board = new Board(4, 1);
    board.setWall(1, 2, true, true); // only the given wall is fixed - nothing else is sealed
    const cellGroup = new Map([
      [0, 0],
      [1, 0],
      [2, 1],
      [3, 1],
    ]);
    expect(
      isPaintComplete(board, cellGroup, { sizeBounds: { min: 2, max: 2 }, forbidIdenticalAdjacent: false }),
    ).toBe(true);
  });

  it("is not complete until every cell has a color", () => {
    const board = new Board(4, 1);
    board.setWall(1, 2, true, true);
    const cellGroup = new Map([
      [0, 0],
      [1, 0],
      [2, 1],
    ]);
    expect(
      isPaintComplete(board, cellGroup, { sizeBounds: { min: 2, max: 2 }, forbidIdenticalAdjacent: false }),
    ).toBe(false);
  });

  it("rejects a coloring that splits a required (fixed-open) connection, even when the split looks valid on its own", () => {
    const board = new Board(4, 1);
    board.setWall(0, 1, false, true); // fixed OPEN: 0 and 1 must be the same piece

    // Every cell painted a different color looks like 4 valid monominoes at a glance -
    // but 0 and 1 are required to be the same piece, so forcing them together must
    // produce a 2-cell region, which the monomino-only rule below rejects.
    const cellGroup = new Map([
      [0, 0],
      [1, 1],
      [2, 2],
      [3, 3],
    ]);
    expect(isPaintComplete(board, cellGroup, { sizeBounds: { min: 1, max: 1 } })).toBe(false);
  });
});
