import type { Board } from "./board.js";
import { extractRegions } from "./regions.js";
import { resolveRules, type PuzzleRules } from "./rules.js";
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

export function validatePuzzle(board: Board, rules: PuzzleRules): ValidationResult {
  const resolved = resolveRules(rules);
  const regions = extractRegions(board);
  const cellToRegion = new Map<number, number>();

  const results: RegionResult[] = regions.map((region, index) => {
    for (const cell of region.cells) cellToRegion.set(cell, index);
    const violations: string[] = [];
    const shapeName = resolved.catalog.match(toOffsets(board, region.cells));
    if (shapeName === null) {
      violations.push(`Peca de ${region.cells.length} celula(s) nao corresponde a nenhum formato permitido`);
    }
    for (const cell of region.cells) {
      const hint = resolved.hints.get(cell);
      if (hint !== undefined && hint !== shapeName) {
        violations.push(
          `Celula ${cell} exige a peca "${hint}", mas a peca encontrada e "${shapeName ?? "desconhecida"}"`,
        );
      }
    }
    return { cells: region.cells, shapeName, violations };
  });

  if (resolved.forbidIdenticalAdjacent) {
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
          const message = `Pecas identicas (${a.shapeName}) coladas`;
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

  const hintNames = new Set<string>();
  for (const cell of draftCells) {
    const hint = resolved.hints.get(cell);
    if (hint !== undefined) hintNames.add(hint);
  }
  if (hintNames.size > 1) {
    return [`Celula com pistas conflitantes: ${[...hintNames].join(", ")}`];
  }

  const allowedShapes =
    hintNames.size === 1 ? resolved.shapes.filter((s) => s.name === [...hintNames][0]) : resolved.shapes;

  const offsets = draftCells.map((id): Offset => [board.rowOf(id), board.colOf(id)]);
  if (!canBecomeValidPiece(offsets, allowedShapes)) {
    return [`Essas ${draftCells.length} celulas nao podem formar nenhuma peca valida`];
  }
  return [];
}
