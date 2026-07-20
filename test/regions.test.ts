import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";
import { extractRegions } from "../src/regions.js";

describe("extractRegions", () => {
  it("returns a single region when there are no walls", () => {
    const board = new Board(2, 2);
    const regions = extractRegions(board);
    expect(regions).toHaveLength(1);
    expect(regions[0]!.cells).toHaveLength(4);
  });

  it("splits into separate regions when walls fully separate two areas", () => {
    const board = new Board(2, 2);
    board.setWall(0, 1, true);
    board.setWall(2, 3, true);
    const regions = extractRegions(board);
    expect(regions).toHaveLength(2);
    expect(regions.map((r) => r.cells.length).sort()).toEqual([2, 2]);
  });
});
