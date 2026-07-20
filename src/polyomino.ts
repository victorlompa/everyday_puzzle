import { canonicalKey, type Offset, type ShapeDef } from "./shapes.js";

function normalizeToOrigin(cells: readonly Offset[]): Offset[] {
  const minR = Math.min(...cells.map(([r]) => r));
  const minC = Math.min(...cells.map(([, c]) => c));
  return cells
    .map((offset): Offset => [offset[0] - minR, offset[1] - minC])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

export function generateFixedPolyominoes(size: number): Offset[][] {
  if (size < 1) throw new Error("size must be >= 1");
  let current: Offset[][] = [[[0, 0]]];

  for (let n = 2; n <= size; n++) {
    const seen = new Set<string>();
    const next: Offset[][] = [];
    for (const shape of current) {
      const cellSet = new Set(shape.map(([r, c]) => `${r},${c}`));
      for (const [r, c] of shape) {
        const candidates: Offset[] = [
          [r - 1, c],
          [r + 1, c],
          [r, c - 1],
          [r, c + 1],
        ];
        for (const [nr, nc] of candidates) {
          if (cellSet.has(`${nr},${nc}`)) continue;
          const grown = normalizeToOrigin([...shape, [nr, nc]]);
          const key = grown.map(([gr, gc]) => `${gr},${gc}`).join(";");
          if (!seen.has(key)) {
            seen.add(key);
            next.push(grown);
          }
        }
      }
    }
    current = next;
  }

  return current;
}

export function generateFreePolyominoes(size: number): Offset[][] {
  const fixed = generateFixedPolyominoes(size);
  const seen = new Set<string>();
  const free: Offset[][] = [];
  for (const shape of fixed) {
    const key = canonicalKey(shape);
    if (!seen.has(key)) {
      seen.add(key);
      free.push(shape);
    }
  }
  return free;
}

export function sizeRangeCatalog(min: number, max: number): ShapeDef[] {
  if (min < 1 || max < min) throw new Error("Invalid size range");
  const shapes: ShapeDef[] = [];
  for (let size = min; size <= max; size++) {
    generateFreePolyominoes(size).forEach((cells, index) => {
      shapes.push({ name: `P${size}-${index}`, cells });
    });
  }
  return shapes;
}
