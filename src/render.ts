import type { Board } from "./board.js";

function activeAt(board: Board, r: number, c: number): boolean {
  return board.inBounds(r, c) && board.isActive(board.cellId(r, c));
}

function wallBetween(board: Board, r1: number, c1: number, r2: number, c2: number): boolean {
  const aActive = activeAt(board, r1, c1);
  const bActive = activeAt(board, r2, c2);
  if (!aActive && !bActive) return false;
  if (!aActive || !bActive) return true;
  return !board.isOpen(board.cellId(r1, c1), board.cellId(r2, c2));
}

export function renderBoard(board: Board, labelFor?: (cellId: number) => string): string {
  const lines: string[] = [];

  for (let r = 0; r <= board.height; r++) {
    let top = "+";
    for (let c = 0; c < board.width; c++) {
      const isWall = wallBetween(board, r - 1, c, r, c);
      top += (isWall ? "---" : "   ") + "+";
    }
    lines.push(top);

    if (r < board.height) {
      let mid = "";
      for (let c = 0; c <= board.width; c++) {
        const isWall = wallBetween(board, r, c - 1, r, c);
        mid += isWall ? "|" : " ";
        if (c < board.width) {
          const active = activeAt(board, r, c);
          const cellId = board.cellId(r, c);
          const label = active ? (labelFor ? labelFor(cellId) : " ") : " ";
          mid += ` ${label} `;
        }
      }
      lines.push(mid);
    }
  }

  return lines.join("\n");
}
