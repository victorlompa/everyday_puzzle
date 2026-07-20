import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";

describe("Board with activeMask", () => {
  it("only counts and lists active cells", () => {
    const board = new Board(3, 1, [true, false, true]);
    expect(board.cellCount).toBe(2);
    expect(board.allCellIds()).toEqual([0, 2]);
  });

  it("never returns inactive cells as neighbors", () => {
    const board = new Board(3, 1, [true, false, true]);
    expect(board.neighbors(0)).toEqual([]);
    expect(board.neighbors(2)).toEqual([]);
    expect(board.areAdjacent(0, 2)).toBe(false);
  });

  it("rejects a mask of the wrong length", () => {
    expect(() => new Board(3, 1, [true, false])).toThrow();
  });

  it("defaults to a fully active rectangle when no mask is given", () => {
    const board = new Board(2, 2);
    expect(board.cellCount).toBe(4);
    expect(board.isActive(0)).toBe(true);
  });
});
