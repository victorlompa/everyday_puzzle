import type { Board } from "./board.js";

export function connectedDrawOrder(board: Board, cells: readonly number[]): number[] {
  if (cells.length === 0) return [];
  const remaining = new Set(cells);
  const start = cells[0]!;
  remaining.delete(start);
  const order = [start];
  const queue = [start];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const neighbor of board.neighbors(current)) {
      if (remaining.has(neighbor)) {
        remaining.delete(neighbor);
        order.push(neighbor);
        queue.push(neighbor);
      }
    }
  }
  return order;
}

export class ArtisanSession {
  private readonly board: Board;
  private draft: number[] = [];

  constructor(board: Board) {
    this.board = board;
  }

  get draftCells(): readonly number[] {
    return this.draft;
  }

  draw(cellId: number): void {
    if (this.draft.includes(cellId)) return;
    if (this.draft.length > 0) {
      const touchesDraft = this.draft.some((cell) => this.board.areAdjacent(cell, cellId));
      if (!touchesDraft) {
        throw new Error("A celula precisa ser adjacente a peca sendo desenhada");
      }
    }
    this.draft.push(cellId);
  }

  undo(): void {
    this.draft.pop();
  }

  clear(): void {
    this.draft = [];
  }

  closeWalls(): readonly number[] {
    if (this.draft.length === 0) {
      throw new Error("Nao ha peca em desenho para fechar");
    }
    const draftSet = new Set(this.draft);
    for (const cellId of this.draft) {
      for (const neighbor of this.board.neighbors(cellId)) {
        const staysInside = draftSet.has(neighbor);
        this.board.setWall(cellId, neighbor, !staysInside, true);
      }
    }
    const closed = this.draft;
    this.draft = [];
    return closed;
  }
}
