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
  readonly hints?: ReadonlyMap<number, string>;
  readonly symbols?: SymbolRule;
}

interface ResolvedShapesRules {
  readonly mode: "shapes";
  readonly shapes: readonly ShapeDef[];
  readonly catalog: ShapeCatalog;
  readonly forbidIdenticalAdjacent: boolean;
  readonly hints: ReadonlyMap<number, string>;
  readonly maxPieceSize: number;
}

interface ResolvedSymbolsRules {
  readonly mode: "symbols";
  readonly shapes?: undefined;
  readonly catalog?: undefined;
  readonly forbidIdenticalAdjacent: false;
  readonly hints: ReadonlyMap<number, string>;
  readonly maxPieceSize: number;
  readonly symbolCount: number;
  readonly cellSymbols: ReadonlyMap<number, number>;
}

export type ResolvedRules = ResolvedShapesRules | ResolvedSymbolsRules;

function resolveSymbolRules(rules: PuzzleRules, symbols: SymbolRule): ResolvedSymbolsRules {
  if (rules.catalog || rules.sizeBounds) {
    throw new Error("PuzzleRules.symbols can't be combined with 'catalog' or 'sizeBounds'");
  }
  if (rules.forbidIdenticalAdjacent) {
    throw new Error("PuzzleRules.symbols can't be combined with 'forbidIdenticalAdjacent'");
  }
  if (rules.hints && rules.hints.size > 0) {
    throw new Error("PuzzleRules.symbols can't be combined with 'hints'");
  }
  if (symbols.count < 1) {
    throw new Error("symbols.count must be >= 1");
  }
  for (const symbolType of symbols.cellSymbols.values()) {
    if (symbolType < 0 || symbolType >= symbols.count) {
      throw new Error(`symbols.cellSymbols contains an out-of-range symbol type "${symbolType}"`);
    }
  }
  return {
    mode: "symbols",
    forbidIdenticalAdjacent: false,
    hints: new Map(),
    maxPieceSize: Infinity,
    symbolCount: symbols.count,
    cellSymbols: symbols.cellSymbols,
  };
}

export function resolveRules(rules: PuzzleRules): ResolvedRules {
  if (rules.symbols) return resolveSymbolRules(rules, rules.symbols);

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
    mode: "shapes",
    shapes,
    catalog: buildCatalog(shapes),
    forbidIdenticalAdjacent: rules.forbidIdenticalAdjacent ?? true,
    hints,
    maxPieceSize: Math.max(...shapes.map((s) => s.cells.length)),
  };
}
