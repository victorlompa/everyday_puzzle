import { generateRandomBoardShape } from "./boardshape.js";
import { FULL_CATALOG } from "./fullCatalog.js";
import { generatePuzzle, type GeneratedPuzzle } from "./generator.js";
import type { PuzzleRules } from "./rules.js";
import type { ShapeDef } from "./shapes.js";

export type Difficulty = "small" | "medium" | "large" | "extreme";

const DIFFICULTY_CELL_COUNT: Record<Difficulty, [number, number]> = {
  small: [10, 15],
  medium: [16, 25],
  large: [26, 32],
  extreme: [33, 50],
};

const MAX_ATTEMPTS = 30;

export interface RandomGameOptions {
  readonly difficulty: Difficulty;
  readonly random?: () => number;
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

function attemptRandomGame(targetCells: number, random: () => number): Omit<RandomGame, "attempts"> {
  const shape = generateRandomBoardShape(targetCells, random);

  let rules: PuzzleRules;
  let hasTinyPiece = false;
  if (random() < 0.25) {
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

  const forbidIdenticalAdjacent = hasTinyPiece || random() < 0.7;
  rules = { ...rules, forbidIdenticalAdjacent };

  const hintCount = random() < 0.5 ? 0 : 1 + Math.floor(random() * 2);

  const puzzle = generatePuzzle({
    width: shape.width,
    height: shape.height,
    activeMask: shape.mask,
    rules,
    random,
    hintCount,
  });

  const activeRules: string[] = [];
  activeRules.push(
    puzzle.rules.catalog
      ? `allowed pieces: ${puzzle.rules.catalog.map((s) => s.name).join(", ")}`
      : `any piece from ${puzzle.rules.sizeBounds!.min} to ${puzzle.rules.sizeBounds!.max} cells`,
  );
  if (forbidIdenticalAdjacent) activeRules.push("identical pieces can't touch");
  if (hintCount > 0) activeRules.push(`${hintCount} piece hint(s) revealed`);

  return { puzzle, activeRules };
}

export function createRandomGame(options: RandomGameOptions): RandomGame {
  const random = options.random ?? Math.random;
  const [min, max] = DIFFICULTY_CELL_COUNT[options.difficulty];
  const targetCells = Math.floor(getRandomFloat(min, max, random));

  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const result = attemptRandomGame(targetCells, random);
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
