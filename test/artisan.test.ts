import { describe, expect, it } from "vitest";
import { ArtisanSession } from "../src/artisan.js";
import { Board } from "../src/board.js";
import { extractRegions } from "../src/regions.js";

describe("ArtisanSession", () => {
  it("closes walls around a freely drawn piece, leaving internal edges open", () => {
    const board = new Board(4, 1);
    const artisan = new ArtisanSession(board);
    artisan.draw(0);
    artisan.draw(1);
    artisan.draw(2);
    artisan.draw(3);
    const closed = artisan.closeWalls();

    expect(closed).toEqual([0, 1, 2, 3]);
    expect(board.isOpen(0, 1)).toBe(true);
    expect(board.isOpen(1, 2)).toBe(true);
    expect(board.isOpen(2, 3)).toBe(true);
    expect(extractRegions(board)).toHaveLength(1);
  });

  it("rejects drawing a cell that is not adjacent to the current draft", () => {
    const board = new Board(4, 1);
    const artisan = new ArtisanSession(board);
    artisan.draw(0);
    expect(() => artisan.draw(3)).toThrow();
  });

  it("marks the boundary between two closed pieces as a fixed wall", () => {
    const board = new Board(4, 1);
    const artisan = new ArtisanSession(board);
    artisan.draw(0);
    artisan.draw(1);
    artisan.draw(2);
    artisan.closeWalls();

    const edge = board.getEdge(2, 3);
    expect(edge.wall).toBe(true);
    expect(edge.fixed).toBe(true);
  });

  it("clears the draft after closing, ready for the next piece", () => {
    const board = new Board(4, 1);
    const artisan = new ArtisanSession(board);
    artisan.draw(0);
    artisan.draw(1);
    artisan.closeWalls();
    expect(artisan.draftCells).toHaveLength(0);
  });
});
