import { Board } from "./board.js";
import { extractRegions } from "./regions.js";
import { resolveRules, type PuzzleRules, type ResolvedRules } from "./rules.js";
import { canBecomeValidPiece, canonicalKey, type Offset } from "./shapes.js";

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

function symbolCountsOf(resolved: ResolvedRules, cells: readonly number[]): Map<number, number> {
  const counts = new Map<number, number>();
  const symbols = resolved.symbols;
  if (!symbols) return counts;
  for (const cell of cells) {
    const symbol = symbols.cellSymbols.get(cell);
    if (symbol === undefined) continue;
    counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
  }
  return counts;
}

export function validatePuzzle(board: Board, rules: PuzzleRules): ValidationResult {
  const resolved = resolveRules(rules);
  const regions = extractRegions(board);
  const cellToRegion = new Map<number, number>();
  const regionKeys: string[] = [];

  const results: RegionResult[] = regions.map((region, index) => {
    for (const cell of region.cells) cellToRegion.set(cell, index);
    const violations: string[] = [];
    const offsets = toOffsets(board, region.cells);
    const key = canonicalKey(offsets);
    regionKeys.push(key);

    let shapeName: string | null = null;
    if (resolved.catalog) {
      shapeName = resolved.catalog.match(offsets);
      if (shapeName === null) {
        violations.push(`Piece of ${region.cells.length} cell(s) doesn't match any allowed shape`);
      }
    }

    if (resolved.symbols) {
      const counts = symbolCountsOf(resolved, region.cells);
      const hasEachOnce =
        counts.size === resolved.symbols.count && [...counts.values()].every((c) => c === 1);
      if (!hasEachOnce) {
        violations.push(
          `Piece has ${counts.size} of the ${resolved.symbols.count} required symbol(s), and must have exactly one of each`,
        );
      }
    }

    for (const cell of region.cells) {
      const pin = resolved.shapeCellDefs.get(cell);
      if (pin && canonicalKey(pin.cells) !== key) {
        violations.push(`Cell ${cell} requires a piece shaped like "${pin.name}", but this piece doesn't match`);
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

        if (regionKeys[regionIndex] === regionKeys[neighborRegion]) {
          const message = "Identical pieces touching";
          (results[regionIndex]!.violations as string[]).push(message);
          (results[neighborRegion]!.violations as string[]).push(message);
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

  if (resolved.symbols) {
    const counts = symbolCountsOf(resolved, draftCells);
    for (const count of counts.values()) {
      if (count > 1) return ["This piece already has more than one of the same symbol"];
    }
  }

  if (resolved.shapes) {
    const requiredShapeNames = new Set<string>();
    for (const cell of draftCells) {
      const pin = resolved.shapeCellDefs.get(cell);
      if (pin) requiredShapeNames.add(pin.name);
    }
    if (requiredShapeNames.size > 1) {
      return [`Cell has conflicting required shapes: ${[...requiredShapeNames].join(", ")}`];
    }

    const allowedShapes =
      requiredShapeNames.size === 1
        ? resolved.shapes.filter((s) => s.name === [...requiredShapeNames][0])
        : resolved.shapes;

    const offsets = draftCells.map((id): Offset => [board.rowOf(id), board.colOf(id)]);
    if (!canBecomeValidPiece(offsets, allowedShapes)) {
      return [`These ${draftCells.length} cells can't form any valid piece`];
    }
  }

  return [];
}

/**
 * Walls are meant to be a visual aid, not something the player must manually seal for
 * every piece: this checks whether a board is "solved" purely from paint colors, using
 * a cell's fixed (given) walls as the only mandatory boundaries and letting color alone
 * decide everything else. A fixed edge always overrides paint color - both a fixed wall
 * (can't be painted away) and a fixed opening (can't be split by painting the two sides
 * different colors, which would silently accept a different partition than the one the
 * generator actually proved unique).
 */
export function buildEffectiveBoard(board: Board, cellGroup: ReadonlyMap<number, number>): Board {
  const mask = Array.from({ length: board.width * board.height }, (_, id) => board.isActive(id));
  const effective = new Board(board.width, board.height, mask);
  for (const cell of board.allCellIds()) {
    for (const neighbor of board.neighbors(cell)) {
      if (neighbor <= cell) continue;
      const edge = board.getEdge(cell, neighbor);
      let wall: boolean;
      if (edge.fixed) {
        wall = edge.wall;
      } else {
        const colorA = cellGroup.get(cell);
        const colorB = cellGroup.get(neighbor);
        wall = colorA !== undefined && colorB !== undefined && colorA !== colorB;
      }
      effective.setWall(cell, neighbor, wall, true);
    }
  }
  return effective;
}

/**
 * A wall between two directly-adjacent cells always means "these are different
 * pieces" (see ArtisanSession.closeWalls - the only place walls get set for a real
 * solution, and it never leaves a wall inside one piece). extractRegions only checks
 * reachability through *open* edges, so it's blind to a subtler problem: two cells
 * with a fixed wall directly between them can still get flood-filled into the same
 * region by going the long way around through other open cells. That "loop-around"
 * must be treated as incomplete/invalid even though every individual region built
 * from it can otherwise look valid (right symbol counts, right shape, etc).
 */
export function hasWallInsideARegion(board: Board, effectiveBoard: Board): boolean {
  const regions = extractRegions(effectiveBoard);
  const regionOf = new Map<number, number>();
  regions.forEach((region, index) => {
    for (const cell of region.cells) regionOf.set(cell, index);
  });
  for (const cell of board.allCellIds()) {
    for (const neighbor of board.neighbors(cell)) {
      if (neighbor <= cell) continue;
      const edge = board.getEdge(cell, neighbor);
      if (edge.fixed && edge.wall && regionOf.get(cell) === regionOf.get(neighbor)) {
        return true;
      }
    }
  }
  return false;
}

export function isPaintComplete(
  board: Board,
  cellGroup: ReadonlyMap<number, number>,
  rules: PuzzleRules,
): boolean {
  if (cellGroup.size !== board.cellCount) return false;
  const effectiveBoard = buildEffectiveBoard(board, cellGroup);
  if (hasWallInsideARegion(board, effectiveBoard)) return false;
  return validatePuzzle(effectiveBoard, rules).valid;
}
