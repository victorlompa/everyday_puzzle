import { sizeRangeCatalog } from "./polyomino.js";
import { buildCatalog, type ShapeCatalog, type ShapeDef } from "./shapes.js";

export interface PuzzleRules {
  readonly catalog?: readonly ShapeDef[];
  readonly sizeBounds?: { readonly min: number; readonly max: number };
  readonly forbidIdenticalAdjacent?: boolean;
  readonly hints?: ReadonlyMap<number, string>;
}

export interface ResolvedRules {
  readonly shapes: readonly ShapeDef[];
  readonly catalog: ShapeCatalog;
  readonly forbidIdenticalAdjacent: boolean;
  readonly hints: ReadonlyMap<number, string>;
  readonly maxPieceSize: number;
}

export function resolveRules(rules: PuzzleRules): ResolvedRules {
  const shapes =
    rules.catalog ??
    (rules.sizeBounds ? sizeRangeCatalog(rules.sizeBounds.min, rules.sizeBounds.max) : undefined);
  if (!shapes || shapes.length === 0) {
    throw new Error("PuzzleRules needs 'catalog' or 'sizeBounds' with at least one shape");
  }
  const hints = rules.hints ?? new Map();
  for (const shapeName of hints.values()) {
    if (!shapes.some((s) => s.name === shapeName)) {
      throw new Error(`Hint points to a piece "${shapeName}" that doesn't exist in the catalog`);
    }
  }
  return {
    shapes,
    catalog: buildCatalog(shapes),
    forbidIdenticalAdjacent: rules.forbidIdenticalAdjacent ?? true,
    hints,
    maxPieceSize: Math.max(...shapes.map((s) => s.cells.length)),
  };
}
