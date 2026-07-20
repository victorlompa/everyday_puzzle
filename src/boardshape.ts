export interface BoardShape {
  readonly width: number;
  readonly height: number;
  readonly mask: readonly boolean[];
}

export function generateRandomBoardShape(cellCount: number, random: () => number): BoardShape {
  if (cellCount < 1) throw new Error("cellCount must be >= 1");

  const canvasSize = Math.max(3, Math.ceil(Math.sqrt(cellCount) * 2.4));
  const cx = Math.floor(canvasSize / 2);
  const cy = Math.floor(canvasSize / 2);
  const key = (r: number, c: number) => r * canvasSize + c;

  const included = new Set<number>([key(cy, cx)]);
  const frontier = new Set<number>();
  const addFrontier = (r: number, c: number) => {
    if (r < 0 || r >= canvasSize || c < 0 || c >= canvasSize) return;
    const k = key(r, c);
    if (!included.has(k)) frontier.add(k);
  };
  addFrontier(cy - 1, cx);
  addFrontier(cy + 1, cx);
  addFrontier(cy, cx - 1);
  addFrontier(cy, cx + 1);

  while (included.size < cellCount) {
    if (frontier.size === 0) break;
    const options = [...frontier];
    const pick = options[Math.floor(random() * options.length)]!;
    frontier.delete(pick);
    included.add(pick);
    const r = Math.floor(pick / canvasSize);
    const c = pick % canvasSize;
    addFrontier(r - 1, c);
    addFrontier(r + 1, c);
    addFrontier(r, c - 1);
    addFrontier(r, c + 1);
  }

  let minR = canvasSize;
  let maxR = -1;
  let minC = canvasSize;
  let maxC = -1;
  for (const k of included) {
    const r = Math.floor(k / canvasSize);
    const c = k % canvasSize;
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (c < minC) minC = c;
    if (c > maxC) maxC = c;
  }

  const width = maxC - minC + 1;
  const height = maxR - minR + 1;
  const mask = new Array<boolean>(width * height).fill(false);
  for (const k of included) {
    const r = Math.floor(k / canvasSize) - minR;
    const c = (k % canvasSize) - minC;
    mask[r * width + c] = true;
  }

  return { width, height, mask };
}
