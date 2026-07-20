import { useEffect, useState, type CSSProperties, type MouseEvent } from "react";
import type { Board, Offset } from "./engine";
import { MiniShape } from "./MiniShape";
import { PALETTE } from "./palette";
import { HATCH_BACKGROUND, OPEN_COLOR, WALL_COLOR } from "./ruleStyles";
import { SymbolGlyph } from "./SymbolGlyph";

const CELL_SIZE = 40;
const SOFT_VIOLATION_COLOR = "#d32f2f";

export interface BoardGridProps {
  readonly board: Board;
  readonly cellGroup: ReadonlyMap<number, number>;
  readonly violatingCells: ReadonlySet<number>;
  readonly shapeCellOverlay?: ReadonlyMap<number, readonly Offset[]>;
  readonly symbolOverlay?: ReadonlyMap<number, number>;
  /** When set, hovering an edge toggles just that one wall instead of painting the cell. */
  readonly wallTool?: "add" | "erase";
  readonly onPaint: (cellId: number) => void;
  readonly onSeal: (cellId: number) => void;
  readonly onEdgeClick?: (cellId: number, neighborId: number) => void;
}

const EDGE_HIT_SIZE = 12;

interface EdgeVisual {
  readonly thickness: number;
  readonly style: CSSProperties;
}

function edgeVisual(hasWall: boolean, isColorBoundary: boolean, violating: boolean): EdgeVisual {
  if (hasWall) {
    return violating
      ? { thickness: 3, style: { backgroundImage: HATCH_BACKGROUND } }
      : { thickness: 3, style: { background: WALL_COLOR } };
  }
  if (isColorBoundary && violating) {
    return { thickness: 2, style: { background: SOFT_VIOLATION_COLOR } };
  }
  return { thickness: 1, style: { background: OPEN_COLOR } };
}

export function BoardGrid({
  board,
  cellGroup,
  violatingCells,
  shapeCellOverlay,
  symbolOverlay,
  wallTool,
  onPaint,
  onSeal,
  onEdgeClick,
}: BoardGridProps) {
  const [isPainting, setIsPainting] = useState(false);

  useEffect(() => {
    const stop = () => setIsPainting(false);
    window.addEventListener("mouseup", stop);
    return () => window.removeEventListener("mouseup", stop);
  }, []);

  const paint = (cellId: number) => {
    if (!board.isActive(cellId)) return;
    onPaint(cellId);
  };

  const handleMouseDown = (cellId: number, e: MouseEvent) => {
    e.preventDefault();
    if (!board.isActive(cellId)) return;
    if (wallTool) return; // interior clicks do nothing while a wall tool is active - only edges act
    if (e.ctrlKey || e.metaKey) {
      onSeal(cellId);
      return;
    }
    setIsPainting(true);
    paint(cellId);
  };

  const continuePaint = (cellId: number) => {
    if (isPainting) paint(cellId);
  };

  const colorOf = (cellId: number): number => cellGroup.get(cellId) ?? -1;

  const allIds: number[] = [];
  for (let r = 0; r < board.height; r++) {
    for (let c = 0; c < board.width; c++) allIds.push(board.cellId(r, c));
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${board.width}, ${CELL_SIZE}px)`,
        gridTemplateRows: `repeat(${board.height}, ${CELL_SIZE}px)`,
        width: "fit-content",
      }}
    >
      {allIds.map((id) => {
        const row = board.rowOf(id);
        const col = board.colOf(id);
        const active = board.isActive(id);

        if (!active) {
          return <div key={id} style={{ width: CELL_SIZE, height: CELL_SIZE }} />;
        }

        const group = cellGroup.get(id);
        const violating = violatingCells.has(id);
        const fill = group !== undefined ? PALETTE[group % PALETTE.length]!.fill : "#ffffff";

        const rightId = board.inBounds(row, col + 1) ? board.cellId(row, col + 1) : -1;
        const bottomId = board.inBounds(row + 1, col) ? board.cellId(row + 1, col) : -1;
        const topId = board.inBounds(row - 1, col) ? board.cellId(row - 1, col) : -1;
        const leftId = board.inBounds(row, col - 1) ? board.cellId(row, col - 1) : -1;

        const edgeFor = (neighborId: number): EdgeVisual => {
          if (neighborId === -1 || !board.isActive(neighborId)) {
            return edgeVisual(true, false, false);
          }
          const hasWall = !board.isOpen(id, neighborId);
          const isColorBoundary = colorOf(id) !== colorOf(neighborId);
          return edgeVisual(hasWall, isColorBoundary, violating);
        };

        const top = edgeFor(topId);
        const bottom = edgeFor(bottomId);
        const left = edgeFor(leftId);
        const right = edgeFor(rightId);

        const edgeHitbox = (neighborId: number, style: CSSProperties) => {
          const clickable = !!wallTool && neighborId !== -1 && board.isActive(neighborId);
          return (
            <div
              style={{
                position: "absolute",
                ...style,
                cursor: clickable ? "pointer" : undefined,
                pointerEvents: clickable ? "auto" : "none",
              }}
              onMouseDown={
                clickable
                  ? (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onEdgeClick?.(id, neighborId);
                    }
                  : undefined
              }
            />
          );
        };

        return (
          <div
            key={id}
            style={{
              position: "relative",
              width: CELL_SIZE,
              height: CELL_SIZE,
              background: fill,
              cursor: wallTool ? "default" : "pointer",
              userSelect: "none",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 11,
              fontWeight: 700,
              color: "#444",
            }}
            onMouseDown={(e) => handleMouseDown(id, e)}
            onMouseEnter={() => continuePaint(id)}
            title={`cell ${id}`}
          >
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: top.thickness, ...top.style, pointerEvents: "none" }} />
            <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: bottom.thickness, ...bottom.style, pointerEvents: "none" }} />
            <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: left.thickness, ...left.style, pointerEvents: "none" }} />
            <div style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: right.thickness, ...right.style, pointerEvents: "none" }} />
            {wallTool && (
              <>
                {edgeHitbox(topId, { top: 0, left: 0, right: 0, height: EDGE_HIT_SIZE })}
                {edgeHitbox(bottomId, { bottom: 0, left: 0, right: 0, height: EDGE_HIT_SIZE })}
                {edgeHitbox(leftId, { top: 0, bottom: 0, left: 0, width: EDGE_HIT_SIZE })}
                {edgeHitbox(rightId, { top: 0, bottom: 0, right: 0, width: EDGE_HIT_SIZE })}
              </>
            )}
            {shapeCellOverlay?.get(id) && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                }}
                title="This cell is part of a piece with this exact shape"
              >
                <MiniShape cells={shapeCellOverlay.get(id)!} cellPx={7} color="#5c5c5c" />
              </div>
            )}
            {symbolOverlay?.get(id) !== undefined && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                }}
                title="This cell carries a symbol - every piece needs exactly one of each"
              >
                <SymbolGlyph symbolType={symbolOverlay.get(id)!} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
