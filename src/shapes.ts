export type Offset = readonly [number, number];

export interface ShapeDef {
  readonly name: string;
  readonly cells: readonly Offset[];
}

export function normalize(cells: readonly Offset[]): Offset[] {
  const rows = cells.map(([r]) => r);
  const cols = cells.map(([, c]) => c);
  const minR = Math.min(...rows);
  const minC = Math.min(...cols);
  return cells
    .map((offset): Offset => [offset[0] - minR, offset[1] - minC])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function toKey(cells: readonly Offset[]): string {
  return normalize(cells)
    .map(([r, c]) => `${r},${c}`)
    .join(";");
}

function rotate90([r, c]: Offset): Offset {
  return [c, -r];
}

function reflect([r, c]: Offset): Offset {
  return [r, -c];
}

export function canonicalKey(cells: readonly Offset[]): string {
  const keys: string[] = [];
  let current = cells;
  for (let i = 0; i < 4; i++) {
    keys.push(toKey(current));
    keys.push(toKey(current.map(reflect)));
    current = current.map(rotate90);
  }
  keys.sort();
  return keys[0]!;
}

export function shapeOrientations(shape: ShapeDef): Offset[][] {
  const seen = new Set<string>();
  const orientations: Offset[][] = [];
  let current = shape.cells;

  const record = (cells: readonly Offset[]) => {
    const normalized = normalize(cells);
    const key = normalized.map(([r, c]) => `${r},${c}`).join(";");
    if (!seen.has(key)) {
      seen.add(key);
      orientations.push(normalized);
    }
  };

  for (let i = 0; i < 4; i++) {
    record(current);
    record(current.map(reflect));
    current = current.map(rotate90);
  }
  return orientations;
}

export const DEFAULT_CATALOG: readonly ShapeDef[] = [
  { name: "I3", cells: [[0, 0], [0, 1], [0, 2]] },
  { name: "I4", cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  { name: "O", cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { name: "T", cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
  { name: "L", cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
];

export interface ShapeCatalog {
  match(cells: readonly Offset[]): string | null;
}

function fitsWithinShape(draft: readonly Offset[], shapeOffsets: readonly Offset[]): boolean {
  if (draft.length > shapeOffsets.length) return false;
  const shapeSet = new Set(shapeOffsets.map(([r, c]) => `${r},${c}`));
  const [r0, c0] = draft[0]!;
  for (const [sr, sc] of shapeOffsets) {
    const tr = sr - r0;
    const tc = sc - c0;
    if (draft.every(([r, c]) => shapeSet.has(`${r + tr},${c + tc}`))) return true;
  }
  return false;
}

export function canBecomeValidPiece(cells: readonly Offset[], shapes: readonly ShapeDef[]): boolean {
  if (cells.length === 0) return true;
  const draft = normalize(cells);
  for (const shape of shapes) {
    for (const orientation of shapeOrientations(shape)) {
      if (fitsWithinShape(draft, orientation)) return true;
    }
  }
  return false;
}

export function buildCatalog(shapes: readonly ShapeDef[] = DEFAULT_CATALOG): ShapeCatalog {
  const byKey = new Map<string, string>();
  for (const shape of shapes) {
    const key = canonicalKey(shape.cells);
    const existing = byKey.get(key);
    if (existing) {
      throw new Error(`Duplicate shape in catalog: "${shape.name}" collides with "${existing}"`);
    }
    byKey.set(key, shape.name);
  }
  return {
    match(cells: readonly Offset[]): string | null {
      return byKey.get(canonicalKey(cells)) ?? null;
    },
  };
}
