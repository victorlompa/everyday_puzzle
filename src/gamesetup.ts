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

export interface RuleOverrides {
  readonly forbidIdenticalAdjacent?: boolean;
  readonly hintCount?: number;
  readonly useSymbols?: boolean;
  readonly symbolCount?: number;
  /** Exact set of allowed pieces. Takes priority over `sizeBounds` if both are set. */
  readonly catalog?: readonly ShapeDef[];
  /** Any connected shape within this cell-count range. Ignored if `catalog` is set. */
  readonly sizeBounds?: { readonly min: number; readonly max: number };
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

/**
 * Seeds a symbol assignment that's guaranteed to admit at least one valid free-form
 * partition: partitions the (blank) board with the existing bounded shape solver into
 * regions of size >= symbolCount, then picks symbolCount cells per region to carry one
 * of each symbol type. The seed partition itself is discarded - only the resulting
 * cell -> symbol map survives into the puzzle's rules.
 */
function seedSymbolAssignment(
  shape: BoardShape,
  symbolCount: number,
  random: () => number,
): ReadonlyMap<number, number> {
  const blank = new Board(shape.width, shape.height, shape.mask);
  const seedMax = symbolCount + 2;
  const [found] = solve(blank, { sizeBounds: { min: symbolCount, max: seedMax } }, { limit: 1, random });
  if (!found) {
    throw new Error("Could not seed a symbol layout for this board");
  }
  const cellSymbols = new Map<number, number>();
  for (const region of found) {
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

  const roll = random();
  let rules: PuzzleRules;
  let hasTinyPiece = false;
  const usesSymbols = overrides.useSymbols ?? roll < 0.15;

  if (usesSymbols) {
    const symbolCount = overrides.symbolCount ?? 2 + Math.floor(random() * 2);
    const cellSymbols = seedSymbolAssignment(shape, symbolCount, random);
    rules = { symbols: { count: symbolCount, cellSymbols } };
  } else if (overrides.catalog) {
    rules = { catalog: overrides.catalog };
    hasTinyPiece = overrides.catalog.some((s) => s.cells.length <= 2);
  } else if (overrides.sizeBounds) {
    rules = { sizeBounds: overrides.sizeBounds };
    hasTinyPiece = overrides.sizeBounds.min <= 2;
  } else if (roll < 0.15 + 0.25) {
    const min = 1 + Math.floor(random() * 3);
    const max = min + Math.floor(random() * (5 - min + 1));
    rules = { sizeBounds: { min, max } };
    hasTinyPiece = min <= 2;
  } else {
    const shapeCount = 3 + Math.floor(random() * 4);
    const catalog = pickRandomShapes(FULL_CATALOG, shapeCount, random);
    rules = { catalog };
    hasTinyPiece = catalog.some((s) => s.cells.length <= 2);
  }

  const forbidIdenticalAdjacent =
    !usesSymbols && (overrides.forbidIdenticalAdjacent ?? (hasTinyPiece || random() < 0.7));
  if (!usesSymbols) rules = { ...rules, forbidIdenticalAdjacent };

  const hintCount = usesSymbols
    ? 0
    : (overrides.hintCount ?? (random() < 0.5 ? 0 : 1 + Math.floor(random() * 2)));

  const puzzle = generatePuzzle({
    width: shape.width,
    height: shape.height,
    activeMask: shape.mask,
    rules,
    random,
    hintCount,
  });

  const activeRules: string[] = [];
  if (puzzle.rules.symbols) {
    activeRules.push(`each piece contains exactly one of each of ${puzzle.rules.symbols.count} symbols`);
  } else {
    activeRules.push(
      puzzle.rules.catalog
        ? `allowed pieces: ${puzzle.rules.catalog.map((s) => s.name).join(", ")}`
        : `any piece from ${puzzle.rules.sizeBounds!.min} to ${puzzle.rules.sizeBounds!.max} cells`,
    );
    if (forbidIdenticalAdjacent) activeRules.push("identical pieces can't touch");
    if (hintCount > 0) activeRules.push(`${hintCount} piece hint(s) revealed`);
  }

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
