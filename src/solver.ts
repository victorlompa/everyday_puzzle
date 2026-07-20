import type { Board } from "./board.js";
import { resolveRules, type PuzzleRules, type ResolvedRules } from "./rules.js";
import { canonicalKey, shapeOrientations, type Offset, type ShapeDef } from "./shapes.js";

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

function offsetsOf(board: Board, cells: readonly number[]): Offset[] {
  return cells.map((id): Offset => [board.rowOf(id), board.colOf(id)]);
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

const FREE_GROWTH_SHAPE_NAME = "region";

function isFixedWall(board: Board, a: number, b: number): boolean {
  const edge = board.getEdge(a, b);
  return edge.fixed && edge.wall;
}

/** Exactly one of each symbol type among `cells` (extra unsymboled cells are fine). */
function symbolCountsSatisfied(cells: readonly number[], resolved: ResolvedRules): boolean {
  const symbols = resolved.symbols;
  if (!symbols) return true;
  const counts = new Map<number, number>();
  for (const cell of cells) {
    const symbol = symbols.cellSymbols.get(cell);
    if (symbol === undefined) continue;
    counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  }
  if (counts.size !== symbols.count) return false;
  for (const count of counts.values()) if (count !== 1) return false;
  return true;
}

/** The single shape key required by pinned cells within `cells`, or null if none/conflicting. */
function requiredPinKey(cells: readonly number[], resolved: ResolvedRules): string | null | "conflict" {
  let pinnedKey: string | null = null;
  for (const cell of cells) {
    const pin = resolved.shapeCellDefs.get(cell);
    if (!pin) continue;
    const key = canonicalKey(pin.cells);
    if (pinnedKey === null) pinnedKey = key;
    else if (pinnedKey !== key) return "conflict";
  }
  return pinnedKey;
}

/**
 * Cheap, growth-safe check: do the pinned cells seen *so far* still agree on a single
 * required shape? Once two conflicting pins land in the same growing set this can never
 * become true again (pins already included stay included), so it's safe to prune on.
 */
function pinsStillAgree(cells: readonly number[], resolved: ResolvedRules): boolean {
  return requiredPinKey(cells, resolved) !== "conflict";
}

/** Every pinned cell within `cells` must agree with `cells`' own final shape. */
function shapeCellPinsSatisfied(cells: readonly number[], board: Board, resolved: ResolvedRules): boolean {
  if (resolved.shapeCellDefs.size === 0) return true;
  const pinnedKey = requiredPinKey(cells, resolved);
  if (pinnedKey === null) return true;
  if (pinnedKey === "conflict") return false;
  return canonicalKey(offsetsOf(board, cells)) === pinnedKey;
}

/**
 * Enumerates every connected set of cells containing `root` that satisfies whichever of
 * `symbolCountsSatisfied`/`shapeCellPinsSatisfied` apply (a piece only "completes" once
 * both hold - this is what lets free growth stop at the right size even when a pinned
 * cell is inside it). Uses the standard include/exclude-on-the-smallest-boundary-cell
 * recursion so each connected subset containing `root` is visited exactly once, instead
 * of growing region-by-region and deduping afterwards (which revisits the same subset
 * via every possible growth order).
 */
function freeGrowthPlacementsCoveringCell(board: Board, resolved: ResolvedRules, root: number): Placement[] {
  const results: Placement[] = [];

  function isComplete(cells: readonly number[]): boolean {
    return symbolCountsSatisfied(cells, resolved) && shapeCellPinsSatisfied(cells, board, resolved);
  }

  // A candidate is only addable if EVERY edge from it to an already-included cell is
  // non-fixed-wall - not just the one edge that first exposed it as a neighbor. A
  // fixed wall always means "different piece" (see ArtisanSession.closeWalls), so a
  // cell reachable from the included set through one open edge but walled off from
  // another included cell can never legally join this region, even though a naive
  // per-edge check (skip only the edge just walked) would let it slip in.
  function boundaryCandidates(included: ReadonlySet<number>, excluded: ReadonlySet<number>): number[] {
    const seen = new Set<number>();
    for (const cell of included) {
      for (const neighbor of board.neighbors(cell)) {
        if (included.has(neighbor) || excluded.has(neighbor)) continue;
        seen.add(neighbor);
      }
    }
    const candidates: number[] = [];
    for (const candidate of seen) {
      let blocked = false;
      for (const neighbor of board.neighbors(candidate)) {
        if (included.has(neighbor) && isFixedWall(board, candidate, neighbor)) {
          blocked = true;
          break;
        }
      }
      if (!blocked) candidates.push(candidate);
    }
    return candidates;
  }

  // `visit` is called exactly once per newly-formed `included` set (so it emits at
  // most once per set). `decide` only walks the exclude-branch of the frontier - it
  // never changes `included`, so it must never re-emit; it only ever recurses into
  // `visit` when a pivot actually gets included.
  function visit(included: ReadonlySet<number>, excluded: ReadonlySet<number>): void {
    const cells = [...included];
    if (isComplete(cells)) {
      results.push({ cells, shapeName: FREE_GROWTH_SHAPE_NAME });
    }
    decide(included, excluded);
  }

  function decide(included: ReadonlySet<number>, excluded: ReadonlySet<number>): void {
    const candidates = boundaryCandidates(included, excluded);
    if (candidates.length === 0) return;
    candidates.sort((a, b) => a - b);
    const pivot = candidates[0]!;

    const nextIncluded = new Set(included);
    nextIncluded.add(pivot);
    if (pinsStillAgree([...nextIncluded], resolved)) {
      visit(nextIncluded, excluded);
    }

    const nextExcluded = new Set(excluded);
    nextExcluded.add(pivot);
    decide(included, nextExcluded);
  }

  visit(new Set([root]), new Set());
  return results;
}

function placementsCoveringCell(board: Board, resolved: ResolvedRules, targetCell: number): Placement[] {
  if (!resolved.shapes) {
    return freeGrowthPlacementsCoveringCell(board, resolved, targetCell);
  }
  return shapePlacementsCoveringCell(board, resolved.shapes, targetCell).filter(
    (p) => symbolCountsSatisfied(p.cells, resolved) && shapeCellPinsSatisfied(p.cells, board, resolved),
  );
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
  const regionKey: string[] = [];
  const regionCells: number[][] = [];
  const solutions: Solution[] = [];

  function firstUncovered(): number {
    for (const cell of allCells) if (!regionOf.has(cell)) return cell;
    return -1;
  }

  // In shape mode, `shapeName` already uniquely identifies a congruence class
  // (buildCatalog rejects catalogs with two shapes sharing a canonical key), so it's a
  // free stand-in for "same shape" - no need to recompute canonicalKey per candidate.
  // Free-growth placements only ever carry the "region" placeholder, so their identity
  // has to come from the actual cell shape instead.
  function identityOf(placement: Placement): string {
    return resolved.shapes ? placement.shapeName : canonicalKey(offsetsOf(board, placement.cells));
  }

  function isCompatible(placement: Placement): boolean {
    const cellSet = new Set(placement.cells);
    const candidateIdentity = resolved.forbidIdenticalAdjacent ? identityOf(placement) : "";
    for (const cell of placement.cells) {
      if (regionOf.has(cell)) return false;
      for (const neighbor of board.neighbors(cell)) {
        const edge = board.getEdge(cell, neighbor);
        if (cellSet.has(neighbor)) {
          if (edge.fixed && edge.wall) return false;
        } else {
          if (edge.fixed && !edge.wall) return false;
          if (resolved.forbidIdenticalAdjacent) {
            const neighborRegion = regionOf.get(neighbor);
            if (neighborRegion !== undefined && regionKey[neighborRegion] === candidateIdentity) {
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
    regionKey.push(resolved.forbidIdenticalAdjacent ? identityOf(placement) : "");
    for (const cell of placement.cells) regionOf.set(cell, index);
    return index;
  }

  function unplace(index: number): void {
    for (const cell of regionCells[index]!) regionOf.delete(cell);
    regionCells.pop();
    regionShape.pop();
    regionKey.pop();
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
