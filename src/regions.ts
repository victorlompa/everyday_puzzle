import type { Board } from "./board.js";

export interface Region {
  readonly cells: readonly number[];
}

export function extractRegions(board: Board): Region[] {
  const visited = new Set<number>();
  const regions: Region[] = [];

  for (const start of board.allCellIds()) {
    if (visited.has(start)) continue;
    const stack = [start];
    visited.add(start);
    const cells: number[] = [];

    while (stack.length > 0) {
      const cell = stack.pop()!;
      cells.push(cell);
      for (const neighbor of board.neighbors(cell)) {
        if (visited.has(neighbor)) continue;
        if (board.isOpen(cell, neighbor)) {
          visited.add(neighbor);
          stack.push(neighbor);
        }
      }
    }

    regions.push({ cells });
  }

  return regions;
}
