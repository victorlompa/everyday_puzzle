import type { Offset } from "./engine";

export interface MiniShapeProps {
  readonly cells: readonly Offset[];
  readonly cellPx?: number;
  readonly color?: string;
}

export function MiniShape({ cells, cellPx = 10, color = "#8d8d8d" }: MiniShapeProps) {
  const rows = cells.map(([r]) => r);
  const cols = cells.map(([, c]) => c);
  const minR = Math.min(...rows);
  const minC = Math.min(...cols);
  const width = (Math.max(...cols) - minC + 1) * cellPx;
  const height = (Math.max(...rows) - minR + 1) * cellPx;

  return (
    <svg width={width} height={height} style={{ display: "block" }}>
      {cells.map(([r, c], i) => (
        <rect
          key={i}
          x={(c - minC) * cellPx}
          y={(r - minR) * cellPx}
          width={cellPx - 1}
          height={cellPx - 1}
          fill={color}
          stroke="#333"
          strokeWidth={1}
        />
      ))}
    </svg>
  );
}
