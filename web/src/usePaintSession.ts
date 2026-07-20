import { useCallback, useMemo, useRef, useState } from "react";
import {
  Board,
  evaluateDraft,
  validatePuzzle,
  type PuzzleRules,
  type ValidationResult,
} from "./engine";

export interface BoardSpec {
  readonly width: number;
  readonly height: number;
  readonly activeMask: readonly boolean[] | undefined;
  readonly rules: PuzzleRules;
}

export interface PaintSession {
  readonly board: Board;
  readonly width: number;
  readonly height: number;
  readonly activeMask: readonly boolean[] | undefined;
  readonly rules: PuzzleRules;
  readonly cellGroup: ReadonlyMap<number, number>;
  readonly validation: ValidationResult;
  readonly violatingCells: ReadonlySet<number>;
  readonly isComplete: boolean;
  readonly lastError: string | null;
  paintCell(cellId: number, color: number | null): void;
  sealPiece(cellId: number): void;
  eraseWallsAt(cellId: number): void;
  loadBoard(spec: BoardSpec, existingBoard?: Board, presetGroup?: ReadonlyMap<number, number>): void;
}

/**
 * Walls are only a visual aid while painting: the player never has to manually seal
 * every piece for the board to count as complete. This builds a throwaway Board whose
 * only boundaries are the puzzle's real fixed (given) walls, plus a synthesized wall
 * between any two adjacent cells painted with different colors (an uncolored cell never
 * implies a boundary). Running the normal wall-based validatePuzzle against that board
 * is how completeness gets checked, so the rule logic itself never has to know about
 * paint colors at all.
 *
 * Fixed edges always win over paint color, in both directions: a fixed wall can't be
 * painted away, and - just as important - a fixed *opening* can't be split by painting
 * the two sides different colors. Letting color override a fixed opening would let a
 * player "complete" the board with a different partition than the one the generator
 * actually proved unique, which is indistinguishable from the puzzle being broken.
 */
function buildEffectiveBoard(board: Board, cellGroup: ReadonlyMap<number, number>): Board {
  const mask = Array.from({ length: board.width * board.height }, (_, id) => board.isActive(id));
  const effective = new Board(board.width, board.height, mask);
  for (const cell of board.allCellIds()) {
    for (const neighbor of board.neighbors(cell)) {
      if (neighbor <= cell) continue;
      const edge = board.getEdge(cell, neighbor);
      let wall: boolean;
      if (edge.fixed) {
        wall = edge.wall;
      } else {
        const colorA = cellGroup.get(cell);
        const colorB = cellGroup.get(neighbor);
        wall = colorA !== undefined && colorB !== undefined && colorA !== colorB;
      }
      effective.setWall(cell, neighbor, wall, true);
    }
  }
  return effective;
}

function colorComponentContaining(
  board: Board,
  cellGroup: ReadonlyMap<number, number>,
  start: number,
): number[] {
  const color = cellGroup.get(start);
  if (color === undefined) return [start];
  const visited = new Set<number>([start]);
  const stack = [start];
  const component: number[] = [];
  while (stack.length > 0) {
    const current = stack.pop()!;
    component.push(current);
    for (const neighbor of board.neighbors(current)) {
      if (visited.has(neighbor)) continue;
      if (cellGroup.get(neighbor) === color) {
        visited.add(neighbor);
        stack.push(neighbor);
      }
    }
  }
  return component;
}

function allColorComponents(board: Board, cellGroup: ReadonlyMap<number, number>): number[][] {
  const visited = new Set<number>();
  const components: number[][] = [];
  for (const cellId of cellGroup.keys()) {
    if (visited.has(cellId)) continue;
    const component = colorComponentContaining(board, cellGroup, cellId);
    for (const cell of component) visited.add(cell);
    components.push(component);
  }
  return components;
}

export function usePaintSession(initial: BoardSpec): PaintSession {
  const [spec, setSpec] = useState<BoardSpec>(initial);
  const [version, setVersion] = useState(0);
  const [lastError, setLastError] = useState<string | null>(null);
  const boardRef = useRef(new Board(initial.width, initial.height, initial.activeMask));
  const cellGroupRef = useRef(new Map<number, number>());

  const bump = () => setVersion((v) => v + 1);

  const paintCell = useCallback((cellId: number, color: number | null) => {
    if (!boardRef.current.isActive(cellId)) return;
    const previous = cellGroupRef.current.get(cellId);
    if (previous === color || (previous === undefined && color === null)) return;

    if (color === null) cellGroupRef.current.delete(cellId);
    else cellGroupRef.current.set(cellId, color);
    setLastError(null);
    bump();
  }, []);

  const sealPiece = useCallback((cellId: number) => {
    if (!boardRef.current.isActive(cellId)) return;
    if (!cellGroupRef.current.has(cellId)) return;

    const piece = colorComponentContaining(boardRef.current, cellGroupRef.current, cellId);
    const pieceSet = new Set(piece);
    try {
      for (const cell of piece) {
        for (const neighbor of boardRef.current.neighbors(cell)) {
          const wall = !pieceSet.has(neighbor);
          boardRef.current.setWall(cell, neighbor, wall, false);
        }
      }
      setLastError(null);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : String(err));
    }
    bump();
  }, []);

  const eraseWallsAt = useCallback((cellId: number) => {
    if (!boardRef.current.isActive(cellId)) return;
    try {
      for (const neighbor of boardRef.current.neighbors(cellId)) {
        boardRef.current.setWall(cellId, neighbor, false, false);
      }
      setLastError(null);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : String(err));
    }
    bump();
  }, []);

  const loadBoard = useCallback(
    (newSpec: BoardSpec, existingBoard?: Board, presetGroup?: ReadonlyMap<number, number>) => {
      boardRef.current = existingBoard ?? new Board(newSpec.width, newSpec.height, newSpec.activeMask);
      cellGroupRef.current = presetGroup ? new Map(presetGroup) : new Map();
      setSpec(newSpec);
      setLastError(null);
      bump();
    },
    [],
  );

  const validation = useMemo(
    () => validatePuzzle(boardRef.current, spec.rules),
    [version, spec.rules],
  );

  const violatingCells = useMemo(() => {
    const result = new Set<number>();
    for (const component of allColorComponents(boardRef.current, cellGroupRef.current)) {
      const violations = evaluateDraft(boardRef.current, component, spec.rules);
      if (violations.length > 0) {
        for (const cell of component) result.add(cell);
      }
    }
    return result;
  }, [version, spec.rules]);

  const isComplete = useMemo(() => {
    if (cellGroupRef.current.size !== boardRef.current.cellCount) return false;
    const effectiveBoard = buildEffectiveBoard(boardRef.current, cellGroupRef.current);
    return validatePuzzle(effectiveBoard, spec.rules).valid;
  }, [version, spec.rules]);

  return {
    board: boardRef.current,
    width: spec.width,
    height: spec.height,
    activeMask: spec.activeMask,
    rules: spec.rules,
    cellGroup: cellGroupRef.current,
    validation,
    violatingCells,
    isComplete,
    lastError,
    paintCell,
    sealPiece,
    eraseWallsAt,
    loadBoard,
  };
}
