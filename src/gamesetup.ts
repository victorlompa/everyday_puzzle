import { Board } from "./board.js";
import { generateRandomBoardShape, type BoardShape } from "./boardshape.js";
import { FULL_CATALOG } from "./fullCatalog.js";
import { generatePuzzle, type GeneratedPuzzle } from "./generator.js";
import type { PuzzleRules } from "./rules.js";
import type { ShapeDef } from "./shapes.js";
import { solve } from "./solver.js";

export type Difficulty = "small" | "medium" | "large" | "extreme";

const DIFFICULTY_CELL_COUNT: Record<Difficulty, [number, number]> = {
  small: [10, 15],
  medium: [16, 25],
  large: [26, 32],
  extreme: [33, 50],
};

const MAX_ATTEMPTS = 30;

export type PieceRuleOverride =
  | { readonly kind: "random" }
  | { readonly kind: "none" }
  | { readonly kind: "catalog"; readonly shapes: readonly ShapeDef[] }
  | { readonly kind: "sizeBounds"; readonly min: number; readonly max: number };

export interface RuleOverrides {
  readonly forbidIdenticalAdjacent?: boolean;
  readonly shapeCellCount?: number;
  readonly useSymbols?: boolean;
  readonly symbolCount?: number;
  /** Which piece-shape rule (if any) to use. Omit or `{kind:"random"}` for the historical
   * random pick; `{kind:"none"}` leaves piece size unbounded by shape (only valid when
   * `useSymbols` ends up active). */
  readonly pieces?: PieceRuleOverride;
}

export interface RandomGameOptions {
  readonly difficulty: Difficulty;
  readonly random?: () => number;
  readonly ruleOverrides?: RuleOverrides;
}

export interface RandomGame {
  readonly puzzle: GeneratedPuzzle;
  readonly activeRules: readonly string[];
  readonly attempts: number;
}

function getRandomFloat(min: number, max: number, random: () => number): number {
  return random() * (max - min) + min;
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

function pickRandomShapes(pool: readonly ShapeDef[], count: number, random: () => number): ShapeDef[] {
  return shuffle(pool, random).slice(0, Math.min(count, pool.length));
}

interface PieceRuleResult {
  readonly rule?: Pick<PuzzleRules, "catalog" | "sizeBounds">;
  readonly hasTinyPiece: boolean;
}

function decidePieces(pieces: PieceRuleOverride, random: () => number): PieceRuleResult {
  if (pieces.kind === "none") return { hasTinyPiece: false };
  if (pieces.kind === "catalog") {
    return {
      rule: { catalog: pieces.shapes },
      hasTinyPiece: pieces.shapes.some((s) => s.cells.length <= 2),
    };
  }
  if (pieces.kind === "sizeBounds") {
    return {
      rule: { sizeBounds: { min: pieces.min, max: pieces.max } },
      hasTinyPiece: pieces.min <= 2,
    };
  }
  // "random": historical 25% sizeBounds / 75% catalog split.
  if (random() < 0.25) {
    const min = 1 + Math.floor(random() * 3);
    const max = min + Math.floor(random() * (5 - min + 1));
    return { rule: { sizeBounds: { min, max } }, hasTinyPiece: min <= 2 };
  }
  const shapeCount = 3 + Math.floor(random() * 4);
  const catalog = pickRandomShapes(FULL_CATALOG, shapeCount, random);
  return { rule: { catalog }, hasTinyPiece: catalog.some((s) => s.cells.length <= 2) };
}

/**
 * Seeds a symbol assignment that's guaranteed to admit at least one valid partition:
 * partitions the (blank) board with `pieceRule` if given (or a synthetic size range
 * otherwise), then picks `symbolCount` cells per region to carry one of each symbol
 * type. The seed partition itself is discarded - only the resulting cell -> symbol map
 * survives into the puzzle's rules - so this works whether or not a real piece-shape
 * rule is also active on the final board.
 */
function seedPartitionForSymbols(
  shape: BoardShape,
  symbolCount: number,
  pieceRule: Pick<PuzzleRules, "catalog" | "sizeBounds"> | undefined,
  random: () => number,
): ReadonlyMap<number, number> {
  const blank = new Board(shape.width, shape.height, shape.mask);
  const seedRules: PuzzleRules = pieceRule ?? { sizeBounds: { min: symbolCount, max: symbolCount + 2 } };
  const [found] = solve(blank, seedRules, { limit: 1, random });
  if (!found) {
    throw new Error("Could not seed a symbol layout for this board");
  }
  const cellSymbols = new Map<number, number>();
  for (const region of found) {
    if (region.cells.length < symbolCount) {
      throw new Error(
        `A piece of ${region.cells.length} cell(s) is too small to hold ${symbolCount} symbol(s)`,
      );
    }
    const chosen = shuffle(region.cells, random).slice(0, symbolCount);
    chosen.forEach((cell, symbolType) => cellSymbols.set(cell, symbolType));
  }
  return cellSymbols;
}

function attemptRandomGame(
  targetCells: number,
  random: () => number,
  overrides: RuleOverrides = {},
): Omit<RandomGame, "attempts"> {
  const shape = generateRandomBoardShape(targetCells, random);

  const usesSymbols = overrides.useSymbols ?? random() < 0.15;
  const { rule: pieceRule, hasTinyPiece } = decidePieces(overrides.pieces ?? { kind: "random" }, random);

  let rules: PuzzleRules = { ...pieceRule };
  if (usesSymbols) {
    const symbolCount = overrides.symbolCount ?? 1 + Math.floor(random() * 3);
    const cellSymbols = seedPartitionForSymbols(shape, symbolCount, pieceRule, random);
    rules = { ...rules, symbols: { count: symbolCount, cellSymbols } };
  }
  if (!rules.catalog && !rules.sizeBounds && !rules.symbols) {
    throw new Error("No piece-bounding rule selected: enable a piece-shape rule, symbols, or both");
  }

  const forbidIdenticalAdjacent = overrides.forbidIdenticalAdjacent ?? (hasTinyPiece || random() < 0.7);
  rules = { ...rules, forbidIdenticalAdjacent };

  const shapeCellCount = overrides.shapeCellCount ?? (random() < 0.5 ? 0 : 1 + Math.floor(random() * 2));

  const puzzle = generatePuzzle({
    width: shape.width,
    height: shape.height,
    activeMask: shape.mask,
    rules,
    random,
    shapeCellCount,
  });

  const activeRules: string[] = [];
  if (puzzle.rules.symbols) {
    activeRules.push(`each piece contains exactly one of each of ${puzzle.rules.symbols.count} symbol(s)`);
  }
  if (puzzle.rules.catalog) {
    activeRules.push(`allowed pieces: ${puzzle.rules.catalog.map((s) => s.name).join(", ")}`);
  } else if (puzzle.rules.sizeBounds) {
    activeRules.push(
      `any piece from ${puzzle.rules.sizeBounds.min} to ${puzzle.rules.sizeBounds.max} cells`,
    );
  }
  if (forbidIdenticalAdjacent) activeRules.push("identical pieces can't touch");
  if (puzzle.shapeCells.size > 0) activeRules.push(`${puzzle.shapeCells.size} piece-shape rule(s) pinned`);

  return { puzzle, activeRules };
}

export function createRandomGame(options: RandomGameOptions): RandomGame {
  const random = options.random ?? Math.random;
  const [min, max] = DIFFICULTY_CELL_COUNT[options.difficulty];
  const targetCells = Math.floor(getRandomFloat(min, max, random));

  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const result = attemptRandomGame(targetCells, random, options.ruleOverrides);
      return { ...result, attempts: attempt };
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(
    `Could not generate a game after ${MAX_ATTEMPTS} attempts: ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  );
}
