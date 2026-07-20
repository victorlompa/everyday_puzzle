import type { Board } from "./board.js";
import { resolveRules, type PuzzleRules } from "./rules.js";
import { shapeOrientations } from "./shapes.js";

export interface SolvedRegion {
  readonly cells: readonly number[];
  readonly shapeName: string;
}

export type Solution = readonly SolvedRegion[];

interface Placement {
  readonly cells: readonly number[];
  readonly shapeName: string;
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

function placementsCoveringCell(
  board: Board,
  shapes: ReturnType<typeof resolveRules>["shapes"],
  targetCell: number,
): Placement[] {
  const targetRow = board.rowOf(targetCell);
  const targetCol = board.colOf(targetCell);
  const placements: Placement[] = [];

  for (const shape of shapes) {
    for (const orientation of shapeOrientations(shape)) {
      for (const [anchorR, anchorC] of orientation) {
        const originR = targetRow - anchorR;
        const originC = targetCol - anchorC;
        const cells: number[] = [];
        let inBounds = true;
        for (const [dr, dc] of orientation) {
          const r = originR + dr;
          const c = originC + dc;
          if (!board.inBounds(r, c) || !board.isActive(board.cellId(r, c))) {
            inBounds = false;
            break;
          }
          cells.push(board.cellId(r, c));
        }
        if (inBounds) placements.push({ cells, shapeName: shape.name });
      }
    }
  }
  return placements;
}

export interface SolveOptions {
  readonly limit?: number;
  readonly random?: () => number;
}

export function solve(board: Board, rules: PuzzleRules, options: SolveOptions = {}): Solution[] {
  const resolved = resolveRules(rules);
  const limit = options.limit ?? 2;
  const allCells = board.allCellIds();
  const regionOf = new Map<number, number>();
  const regionShape: string[] = [];
  const regionCells: number[][] = [];
  const solutions: Solution[] = [];

  function firstUncovered(): number {
    for (const cell of allCells) if (!regionOf.has(cell)) return cell;
    return -1;
  }

  function isCompatible(placement: Placement): boolean {
    const cellSet = new Set(placement.cells);
    for (const cell of placement.cells) {
      if (regionOf.has(cell)) return false;
      const hint = resolved.hints.get(cell);
      if (hint !== undefined && hint !== placement.shapeName) return false;
      for (const neighbor of board.neighbors(cell)) {
        const edge = board.getEdge(cell, neighbor);
        if (cellSet.has(neighbor)) {
          if (edge.fixed && edge.wall) return false;
        } else {
          if (edge.fixed && !edge.wall) return false;
          if (resolved.forbidIdenticalAdjacent) {
            const neighborRegion = regionOf.get(neighbor);
            if (neighborRegion !== undefined && regionShape[neighborRegion] === placement.shapeName) {
              return false;
            }
          }
        }
      }
    }
    return true;
  }

  function place(placement: Placement): number {
    const index = regionCells.length;
    regionCells.push([...placement.cells]);
    regionShape.push(placement.shapeName);
    for (const cell of placement.cells) regionOf.set(cell, index);
    return index;
  }

  function unplace(index: number): void {
    for (const cell of regionCells[index]!) regionOf.delete(cell);
    regionCells.pop();
    regionShape.pop();
  }

  function backtrack(): void {
    if (solutions.length >= limit) return;
    const cell = firstUncovered();
    if (cell === -1) {
      solutions.push(
        regionCells.map((cells, i) => ({ cells: [...cells], shapeName: regionShape[i]! })),
      );
      return;
    }
    let candidates = placementsCoveringCell(board, resolved.shapes, cell);
    if (options.random) candidates = shuffle(candidates, options.random);
    for (const placement of candidates) {
      if (solutions.length >= limit) return;
      if (!isCompatible(placement)) continue;
      const index = place(placement);
      backtrack();
      unplace(index);
    }
  }

  backtrack();
  return solutions;
}

export function isUniqueSolution(board: Board, rules: PuzzleRules): boolean {
  return solve(board, rules, { limit: 2 }).length === 1;
}
