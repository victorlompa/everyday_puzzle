import { FULL_CATALOG } from "./fullCatalog.js";
import { sizeRangeCatalog } from "./polyomino.js";
import { buildCatalog, type ShapeCatalog, type ShapeDef } from "./shapes.js";

export interface SymbolRule {
  readonly count: number;
  readonly cellSymbols: ReadonlyMap<number, number>;
}

export interface PuzzleRules {
  readonly catalog?: readonly ShapeDef[];
  readonly sizeBounds?: { readonly min: number; readonly max: number };
  readonly forbidIdenticalAdjacent?: boolean;
  /** Cell -> exact shape name its piece must have (rotation/reflection allowed). A rule,
   * not a reveal - can be combined with any of the other rules below. */
  readonly shapeCells?: ReadonlyMap<number, string>;
  readonly symbols?: SymbolRule;
}

export interface ResolvedRules {
  /** Present iff `catalog`/`sizeBounds` was given - pieces are then drawn from this
   * fixed, enumerable set. Absent means pieces are grown freely, bounded by `symbols`
   * (which `resolveRules` guarantees is present whenever `shapes` is absent). */
  readonly shapes?: readonly ShapeDef[];
  readonly catalog?: ShapeCatalog;
  readonly forbidIdenticalAdjacent: boolean;
  readonly shapeCellDefs: ReadonlyMap<number, ShapeDef>;
  readonly symbols?: SymbolRule;
  readonly maxPieceSize: number;
}

export function resolveRules(rules: PuzzleRules): ResolvedRules {
  const shapes =
    rules.catalog ??
    (rules.sizeBounds ? sizeRangeCatalog(rules.sizeBounds.min, rules.sizeBounds.max) : undefined);
  const symbols = rules.symbols;

  if (!shapes && !symbols) {
    throw new Error(
      "PuzzleRules needs at least one of 'catalog', 'sizeBounds', or 'symbols' to bound piece size",
    );
  }
  if (shapes && shapes.length === 0) {
    throw new Error("PuzzleRules 'catalog'/'sizeBounds' resolved to an empty shape set");
  }
  if (symbols) {
    if (symbols.count < 1) {
      throw new Error("symbols.count must be >= 1");
    }
    for (const symbolType of symbols.cellSymbols.values()) {
      if (symbolType < 0 || symbolType >= symbols.count) {
        throw new Error(`symbols.cellSymbols contains an out-of-range symbol type "${symbolType}"`);
      }
    }
  }

  const shapeUniverse = shapes ?? FULL_CATALOG;
  const shapeCellDefs = new Map<number, ShapeDef>();
  for (const [cell, shapeName] of rules.shapeCells ?? []) {
    const def = shapeUniverse.find((s) => s.name === shapeName);
    if (!def) {
      throw new Error(
        `shapeCells points to a piece "${shapeName}" that doesn't exist in ${shapes ? "the catalog" : "the shape registry"}`,
      );
    }
    shapeCellDefs.set(cell, def);
  }

  return {
    shapes,
    catalog: shapes ? buildCatalog(shapes) : undefined,
    forbidIdenticalAdjacent: rules.forbidIdenticalAdjacent ?? true,
    shapeCellDefs,
    symbols,
    maxPieceSize: shapes ? Math.max(...shapes.map((s) => s.cells.length)) : Infinity,
  };
}
