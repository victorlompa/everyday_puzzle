import type { Offset, ShapeDef } from "./shapes.js";

const MONOMINO: ShapeDef[] = [{ name: "monomino", cells: [[0, 0]] }];

const DOMINO: ShapeDef[] = [{ name: "domino", cells: [[0, 0], [0, 1]] }];

const TROMINOES: ShapeDef[] = [
  { name: "I3", cells: [[0, 0], [0, 1], [0, 2]] },
  { name: "L3", cells: [[0, 0], [0, 1], [1, 0]] },
];

const TETROMINOES: ShapeDef[] = [
  { name: "I4", cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { name: "O4", cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { name: "T4", cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
  { name: "S4", cells: [[0, 1], [0, 2], [1, 0], [1, 1]] },
  { name: "L4", cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
];

const PENTOMINOES: ShapeDef[] = [
  { name: "F5", cells: [[0, 1], [0, 2], [1, 0], [1, 1], [2, 1]] },
  { name: "I5", cells: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] },
  { name: "L5", cells: [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]] },
  { name: "N5", cells: [[0, 1], [1, 1], [2, 0], [2, 1], [3, 0]] },
  { name: "P5", cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]] },
  { name: "T5", cells: [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]] },
  { name: "U5", cells: [[0, 0], [0, 2], [1, 0], [1, 1], [1, 2]] },
  { name: "V5", cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]] },
  { name: "W5", cells: [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]] },
  { name: "X5", cells: [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]] },
  { name: "Y5", cells: [[0, 1], [1, 0], [1, 1], [2, 1], [3, 1]] },
  { name: "Z5", cells: [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]] },
];

export const SHAPES_BY_SIZE: Record<number, readonly ShapeDef[]> = {
  1: MONOMINO,
  2: DOMINO,
  3: TROMINOES,
  4: TETROMINOES,
  5: PENTOMINOES,
};

export const FULL_CATALOG: readonly ShapeDef[] = [
  ...MONOMINO,
  ...DOMINO,
  ...TROMINOES,
  ...TETROMINOES,
  ...PENTOMINOES,
];

export function shapeOffsets(shape: ShapeDef): readonly Offset[] {
  return shape.cells;
}
