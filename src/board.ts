export interface EdgeState {
  readonly wall: boolean;
  readonly fixed: boolean;
}

const OPEN_EDGE: EdgeState = { wall: false, fixed: false };

export class Board {
  readonly width: number;
  readonly height: number;
  private readonly edges = new Map<string, EdgeState>();
  private readonly active: Uint8Array;
  private readonly activeIds: number[];

  constructor(width: number, height: number, activeMask?: readonly boolean[]) {
    if (width <= 0 || height <= 0) {
      throw new Error("Board dimensions must be positive");
    }
    if (activeMask && activeMask.length !== width * height) {
      throw new Error("activeMask length must equal width * height");
    }
    this.width = width;
    this.height = height;
    const total = width * height;
    this.active = new Uint8Array(total);
    if (activeMask) {
      for (let i = 0; i < total; i++) this.active[i] = activeMask[i] ? 1 : 0;
    } else {
      this.active.fill(1);
    }
    this.activeIds = [];
    for (let i = 0; i < total; i++) if (this.active[i]) this.activeIds.push(i);
  }

  get cellCount(): number {
    return this.activeIds.length;
  }

  cellId(row: number, col: number): number {
    return row * this.width + col;
  }

  rowOf(cellId: number): number {
    return Math.floor(cellId / this.width);
  }

  colOf(cellId: number): number {
    return cellId % this.width;
  }

  inBounds(row: number, col: number): boolean {
    return row >= 0 && row < this.height && col >= 0 && col < this.width;
  }

  isActive(cellId: number): boolean {
    return this.active[cellId] === 1;
  }

  neighbors(cellId: number): number[] {
    const row = this.rowOf(cellId);
    const col = this.colOf(cellId);
    const deltas: ReadonlyArray<readonly [number, number]> = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    const result: number[] = [];
    for (const [dr, dc] of deltas) {
      const r = row + dr;
      const c = col + dc;
      if (this.inBounds(r, c)) {
        const id = this.cellId(r, c);
        if (this.isActive(id)) result.push(id);
      }
    }
    return result;
  }

  areAdjacent(a: number, b: number): boolean {
    return this.neighbors(a).includes(b);
  }

  private edgeKey(a: number, b: number): string {
    const [lo, hi] = a < b ? [a, b] : [b, a];
    return `${lo}_${hi}`;
  }

  getEdge(a: number, b: number): EdgeState {
    if (!this.areAdjacent(a, b)) {
      throw new Error(`Cells ${a} and ${b} are not adjacent`);
    }
    return this.edges.get(this.edgeKey(a, b)) ?? OPEN_EDGE;
  }

  isOpen(a: number, b: number): boolean {
    return !this.getEdge(a, b).wall;
  }

  setWall(a: number, b: number, wall: boolean, fixed = false): void {
    if (!this.areAdjacent(a, b)) {
      throw new Error(`Cells ${a} and ${b} are not adjacent`);
    }
    const key = this.edgeKey(a, b);
    const current = this.edges.get(key);
    if (current?.fixed && current.wall !== wall) {
      throw new Error(`Edge between ${a} and ${b} is fixed and cannot change`);
    }
    this.edges.set(key, { wall, fixed: fixed || (current?.fixed ?? false) });
  }

  allCellIds(): number[] {
    return this.activeIds;
  }
}
