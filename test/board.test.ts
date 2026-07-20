import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";

describe("Board", () => {
  it("treats every cell as open by default", () => {
    const board = new Board(2, 2);
    expect(board.isOpen(0, 1)).toBe(true);
    expect(board.isOpen(0, 2)).toBe(true);
  });

  it("throws when querying an edge between non-adjacent cells", () => {
    const board = new Board(3, 3);
    expect(() => board.getEdge(0, 8)).toThrow();
  });

  it("keeps a fixed edge immutable once set", () => {
    const board = new Board(2, 1);
    board.setWall(0, 1, true, true);
    expect(() => board.setWall(0, 1, false)).toThrow();
    expect(() => board.setWall(0, 1, true)).not.toThrow();
  });

  it("allows a non-fixed edge to be toggled freely", () => {
    const board = new Board(2, 1);
    board.setWall(0, 1, true);
    board.setWall(0, 1, false);
    expect(board.isOpen(0, 1)).toBe(true);
  });
});
