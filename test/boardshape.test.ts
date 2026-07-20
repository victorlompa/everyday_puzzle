import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";
import { generateRandomBoardShape } from "../src/boardshape.js";
import { extractRegions } from "../src/regions.js";
import { mulberry32 } from "../src/random.js";

describe("generateRandomBoardShape", () => {
  it("produces exactly cellCount active cells", () => {
    const shape = generateRandomBoardShape(20, mulberry32(1));
    expect(shape.mask.filter(Boolean)).toHaveLength(20);
  });

  it("is trimmed to a tight bounding box (every edge row/col has an active cell)", () => {
    const shape = generateRandomBoardShape(15, mulberry32(2));
    const board = new Board(shape.width, shape.height, shape.mask);
    const hasActiveInRow = (r: number) =>
      Array.from({ length: shape.width }, (_, c) => board.isActive(board.cellId(r, c))).some(Boolean);
    const hasActiveInCol = (c: number) =>
      Array.from({ length: shape.height }, (_, r) => board.isActive(board.cellId(r, c))).some(Boolean);
    expect(hasActiveInRow(0)).toBe(true);
    expect(hasActiveInRow(shape.height - 1)).toBe(true);
    expect(hasActiveInCol(0)).toBe(true);
    expect(hasActiveInCol(shape.width - 1)).toBe(true);
  });

  it("is always a single connected region", () => {
    const shape = generateRandomBoardShape(25, mulberry32(3));
    const board = new Board(shape.width, shape.height, shape.mask);
    expect(extractRegions(board)).toHaveLength(1);
  });

  it("is deterministic for a given seed", () => {
    const a = generateRandomBoardShape(18, mulberry32(42));
    const b = generateRandomBoardShape(18, mulberry32(42));
    expect(a).toEqual(b);
  });

  it("handles cellCount of 1", () => {
    const shape = generateRandomBoardShape(1, mulberry32(5));
    expect(shape.mask).toEqual([true]);
  });
});
