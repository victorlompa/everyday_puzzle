import type { Board } from "./board.js";
import { extractRegions } from "./regions.js";
import { resolveRules, type PuzzleRules, type ResolvedRules } from "./rules.js";
import { canBecomeValidPiece, type Offset } from "./shapes.js";

export interface RegionResult {
  readonly cells: readonly number[];
  readonly shapeName: string | null;
  readonly violations: readonly string[];
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly regions: readonly RegionResult[];
  readonly errors: readonly string[];
}

function toOffsets(board: Board, cells: readonly number[]): Offset[] {
  return cells.map((id): Offset => [board.rowOf(id), board.colOf(id)]);
}

function symbolCountsOf(
  resolved: Extract<ResolvedRules, { mode: "symbols" }>,
  cells: readonly number[],
): Map<number, number> {
  const counts = new Map<number, number>();
  for (const cell of cells) {
    const symbol = resolved.cellSymbols.get(cell);
    if (symbol === undefined) continue;
    counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  }
  return counts;
}

export function validatePuzzle(board: Board, rules: PuzzleRules): ValidationResult {
  const resolved = resolveRules(rules);
  const regions = extractRegions(board);
  const cellToRegion = new Map<number, number>();

  const results: RegionResult[] = regions.map((region, index) => {
    for (const cell of region.cells) cellToRegion.set(cell, index);
    const violations: string[] = [];

    if (resolved.mode === "symbols") {
      const counts = symbolCountsOf(resolved, region.cells);
      const hasEachOnce = counts.size === resolved.symbolCount && [...counts.values()].every((c) => c === 1);
      if (!hasEachOnce) {
        violations.push(
          `Piece has ${counts.size} of the ${resolved.symbolCount} required symbol(s), and must have exactly one of each`,
        );
      }
      return { cells: region.cells, shapeName: null, violations };
    }

    const shapeName = resolved.catalog.match(toOffsets(board, region.cells));
    if (shapeName === null) {
      violations.push(`Piece of ${region.cells.length} cell(s) doesn't match any allowed shape`);
    }
    for (const cell of region.cells) {
      const hint = resolved.hints.get(cell);
      if (hint !== undefined && hint !== shapeName) {
        violations.push(
          `Cell ${cell} requires piece "${hint}", but the piece found is "${shapeName ?? "unknown"}"`,
        );
      }
    }
    return { cells: region.cells, shapeName, violations };
  });

  if (resolved.mode === "shapes" && resolved.forbidIdenticalAdjacent) {
    const checkedPairs = new Set<string>();
    for (const cellId of board.allCellIds()) {
      const regionIndex = cellToRegion.get(cellId)!;
      for (const neighbor of board.neighbors(cellId)) {
        const neighborRegion = cellToRegion.get(neighbor)!;
        if (neighborRegion === regionIndex) continue;
        const pairKey =
          regionIndex < neighborRegion
            ? `${regionIndex}_${neighborRegion}`
            : `${neighborRegion}_${regionIndex}`;
        if (checkedPairs.has(pairKey)) continue;
        checkedPairs.add(pairKey);

        const a = results[regionIndex]!;
        const b = results[neighborRegion]!;
        if (a.shapeName !== null && a.shapeName === b.shapeName) {
          const message = `Identical pieces (${a.shapeName}) touching`;
          (a.violations as string[]).push(message);
          (b.violations as string[]).push(message);
        }
      }
    }
  }

  const errors = results.flatMap((r) => r.violations);
  return { valid: errors.length === 0, regions: results, errors };
}

export function evaluateDraft(
  board: Board,
  draftCells: readonly number[],
  rules: PuzzleRules,
): readonly string[] {
  if (draftCells.length === 0) return [];
  const resolved = resolveRules(rules);

  if (resolved.mode === "symbols") {
    const counts = symbolCountsOf(resolved, draftCells);
    for (const count of counts.values()) {
      if (count > 1) return ["This piece already has more than one of the same symbol"];
    }
    return [];
  }

  const hintNames = new Set<string>();
  for (const cell of draftCells) {
    const hint = resolved.hints.get(cell);
    if (hint !== undefined) hintNames.add(hint);
  }
  if (hintNames.size > 1) {
    return [`Cell has conflicting hints: ${[...hintNames].join(", ")}`];
  }

  const allowedShapes =
    hintNames.size === 1 ? resolved.shapes.filter((s) => s.name === [...hintNames][0]) : resolved.shapes;

  const offsets = draftCells.map((id): Offset => [board.rowOf(id), board.colOf(id)]);
  if (!canBecomeValidPiece(offsets, allowedShapes)) {
    return [`These ${draftCells.length} cells can't form any valid piece`];
  }
  return [];
}
