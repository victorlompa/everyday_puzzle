import type { Board } from "./board.js";
import { resolveRules, type PuzzleRules, type ResolvedRules } from "./rules.js";
import { shapeOrientations, type ShapeDef } from "./shapes.js";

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

function shapePlacementsCoveringCell(
  board: Board,
  shapes: readonly ShapeDef[],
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

const SYMBOL_REGION_SHAPE_NAME = "region";

function isFixedWall(board: Board, a: number, b: number): boolean {
  const edge = board.getEdge(a, b);
  return edge.fixed && edge.wall;
}

/**
 * Enumerates every connected set of cells containing `root` that satisfies the
 * "exactly one of each symbol" constraint (extra unsymboled cells may tag along).
 * Uses the standard include/exclude-on-the-smallest-boundary-cell recursion so each
 * connected subset containing `root` is visited exactly once, instead of growing
 * region-by-region and deduping afterwards (which revisits the same subset via every
 * possible growth order).
 */
function symbolPlacementsCoveringCell(
  board: Board,
  cellSymbols: ReadonlyMap<number, number>,
  symbolCount: number,
  root: number,
): Placement[] {
  const results: Placement[] = [];

  function isComplete(counts: ReadonlyMap<number, number>): boolean {
    if (counts.size !== symbolCount) return false;
    for (const count of counts.values()) if (count !== 1) return false;
    return true;
  }

  function boundaryCandidates(included: ReadonlySet<number>, excluded: ReadonlySet<number>): number[] {
    const candidates: number[] = [];
    for (const cell of included) {
      for (const neighbor of board.neighbors(cell)) {
        if (included.has(neighbor) || excluded.has(neighbor)) continue;
        if (isFixedWall(board, cell, neighbor)) continue;
        if (!candidates.includes(neighbor)) candidates.push(neighbor);
      }
    }
    return candidates;
  }

  // `visit` is called exactly once per newly-formed `included` set (so it emits at
  // most once per set). `decide` only walks the exclude-branch of the frontier - it
  // never changes `included`, so it must never re-emit; it only ever recurses into
  // `visit` when a pivot actually gets included.
  function visit(
    included: ReadonlySet<number>,
    excluded: ReadonlySet<number>,
    counts: ReadonlyMap<number, number>,
  ): void {
    if (isComplete(counts)) {
      results.push({ cells: [...included], shapeName: SYMBOL_REGION_SHAPE_NAME });
    }
    decide(included, excluded, counts);
  }

  function decide(
    included: ReadonlySet<number>,
    excluded: ReadonlySet<number>,
    counts: ReadonlyMap<number, number>,
  ): void {
    const candidates = boundaryCandidates(included, excluded);
    if (candidates.length === 0) return;
    candidates.sort((a, b) => a - b);
    const pivot = candidates[0]!;
    const pivotSymbol = cellSymbols.get(pivot);

    if (pivotSymbol === undefined || !counts.has(pivotSymbol)) {
      const nextIncluded = new Set(included);
      nextIncluded.add(pivot);
      const nextCounts = new Map(counts);
      if (pivotSymbol !== undefined) nextCounts.set(pivotSymbol, 1);
      visit(nextIncluded, excluded, nextCounts);
    }

    const nextExcluded = new Set(excluded);
    nextExcluded.add(pivot);
    decide(included, nextExcluded, counts);
  }

  const rootSymbol = cellSymbols.get(root);
  const initialCounts = new Map<number, number>();
  if (rootSymbol !== undefined) initialCounts.set(rootSymbol, 1);
  visit(new Set([root]), new Set(), initialCounts);

  return results;
}

function placementsCoveringCell(board: Board, resolved: ResolvedRules, targetCell: number): Placement[] {
  if (resolved.mode === "symbols") {
    return symbolPlacementsCoveringCell(board, resolved.cellSymbols, resolved.symbolCount, targetCell);
  }
  return shapePlacementsCoveringCell(board, resolved.shapes, targetCell);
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
    let candidates = placementsCoveringCell(board, resolved, cell);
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
