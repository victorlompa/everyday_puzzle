import { ArtisanSession, connectedDrawOrder } from "./artisan.js";
import { Board } from "./board.js";
import { FULL_CATALOG } from "./fullCatalog.js";
import { resolveRules, type PuzzleRules } from "./rules.js";
import { canonicalKey, type Offset } from "./shapes.js";
import { solve, type Solution } from "./solver.js";

export interface GenerateOptions {
  readonly width: number;
  readonly height: number;
  readonly activeMask?: readonly boolean[];
  readonly rules: PuzzleRules;
  readonly random?: () => number;
  readonly shapeCellCount?: number;
}

export interface GeneratedPuzzle {
  readonly width: number;
  readonly height: number;
  readonly activeMask: readonly boolean[] | undefined;
  readonly rules: PuzzleRules;
  readonly solution: Board;
  readonly solutionRegions: Solution;
  readonly player: Board;
  readonly fixedEdges: ReadonlyArray<readonly [number, number]>;
  readonly shapeCells: ReadonlyMap<number, string>;
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export function generatePuzzle(options: GenerateOptions): GeneratedPuzzle {
  const { width, height, activeMask, rules } = options;
  const random = options.random ?? Math.random;
  resolveRules(rules);

  const blank = new Board(width, height, activeMask);
  const [found] = solve(blank, rules, { limit: 1, random });
  if (!found) {
    throw new Error(`No valid partition found for this board`);
  }

  const usedShapeNames = new Set(found.map((region) => region.shapeName));
  const necessaryRules: PuzzleRules = rules.catalog
    ? { ...rules, catalog: rules.catalog.filter((shape) => usedShapeNames.has(shape.name)) }
    : rules;

  const solution = new Board(width, height, activeMask);
  const artisan = new ArtisanSession(solution);
  for (const region of found) {
    for (const cell of connectedDrawOrder(solution, region.cells)) artisan.draw(cell);
    artisan.closeWalls();
  }

  // Name each found region against the active shape universe, so free-growth
  // ("symbols"-only) regions - whose solver-assigned shapeName is just a "region"
  // placeholder - can still be pinned via shapeCells when they happen to match a
  // named shape. Regions bigger than anything in the universe (only possible in
  // free-growth mode) simply aren't eligible for pinning.
  const shapeUniverse = resolveRules(necessaryRules).shapes ?? FULL_CATALOG;
  function shapeNameFor(region: Solution[number]): string | null {
    const offsets = region.cells.map((c): Offset => [solution.rowOf(c), solution.colOf(c)]);
    const key = canonicalKey(offsets);
    return shapeUniverse.find((s) => canonicalKey(s.cells) === key)?.name ?? null;
  }

  const eligibleForPin = found.filter((r) => shapeNameFor(r) !== null);
  const shapeCellCount = Math.min(options.shapeCellCount ?? 0, eligibleForPin.length);
  const pinRegions = shuffle(eligibleForPin, random).slice(0, shapeCellCount);
  const shapeCells = new Map<number, string>();
  for (const region of pinRegions) {
    const cell = shuffle(region.cells, random)[0]!;
    shapeCells.set(cell, shapeNameFor(region)!);
  }
  const rulesWithShapeCells: PuzzleRules = { ...necessaryRules, shapeCells };

  const allEdges: Array<[number, number]> = [];
  for (const cell of solution.allCellIds()) {
    for (const neighbor of solution.neighbors(cell)) {
      if (cell < neighbor) allEdges.push([cell, neighbor]);
    }
  }

  const buildTrial = (edges: ReadonlyArray<readonly [number, number]>): Board => {
    const trial = new Board(width, height, activeMask);
    for (const [a, b] of edges) trial.setWall(a, b, !solution.isOpen(a, b), true);
    return trial;
  };

  let fixedEdges = allEdges;
  for (const edge of shuffle(allEdges, random)) {
    const candidate = fixedEdges.filter((e) => e !== edge);
    if (solve(buildTrial(candidate), rulesWithShapeCells, { limit: 2 }).length === 1) {
      fixedEdges = candidate;
    }
  }

  const player = buildTrial(fixedEdges);

  return {
    width,
    height,
    activeMask,
    rules: rulesWithShapeCells,
    solution,
    solutionRegions: found,
    player,
    fixedEdges,
    shapeCells,
  };
}
