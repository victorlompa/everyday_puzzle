import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";
import { DEFAULT_CATALOG } from "../src/shapes.js";
import { evaluateDraft, validatePuzzle } from "../src/validate.js";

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
    expect(result.errors.some((e) => e.includes("identicas"))).toBe(true);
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

  it("rejects a region whose cell hint does not match its actual shape", () => {
    const board = new Board(7, 1);
    board.setWall(2, 3, true);
    const result = validatePuzzle(board, {
      catalog: DEFAULT_CATALOG,
      hints: new Map([[0, "I4"]]),
    });
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes("I4"))).toBe(true);
  });

  it("accepts a region whose cell hint matches its actual shape", () => {
    const board = new Board(7, 1);
    board.setWall(2, 3, true);
    const result = validatePuzzle(board, {
      catalog: DEFAULT_CATALOG,
      hints: new Map([[0, "I3"]]),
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

  it("flags a draft touching two cells with conflicting hints", () => {
    const board = new Board(3, 1);
    const violations = evaluateDraft(board, [0, 1], {
      catalog: DEFAULT_CATALOG,
      hints: new Map([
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
