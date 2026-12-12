export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface StitchRun {
  points: Point[];
  /** The thread was cut before this run. */
  trimBefore: boolean;
}

export interface ColorBlock {
  /** CSS hex color, e.g. #e2231a */
  color: string;
  /** Optional thread name from the file. */
  label?: string;
  runs: StitchRun[];
  /** Set for blocks of a combined multi-design job. */
  itemId?: string;
  itemName?: string;
  sourceBlockIndex?: number;
  /** Stable key used by the colour-order editor. */
  key?: string;
}

export interface Design {
  name: string;
  format: string;
  blocks: ColorBlock[];
  stitchCount: number;
  bounds: Bounds;
}

export interface FlatPoint extends Point {
  /** Index into the flat list of sewn points in design order. */
  index: number;
  block: number;
}

export function boundsOf(blocks: ColorBlock[]): Bounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const block of blocks) {
    for (const run of block.runs) {
      for (const point of run.points) {
        if (point.x < minX) minX = point.x;
        if (point.y < minY) minY = point.y;
        if (point.x > maxX) maxX = point.x;
        if (point.y > maxY) maxY = point.y;
      }
    }
  }
  if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  return { minX, minY, maxX, maxY };
}

export function flattenPoints(design: Design): FlatPoint[] {
  const result: FlatPoint[] = [];
  let index = 0;
  design.blocks.forEach((block, blockIndex) => {
    for (const run of block.runs) {
      for (const point of run.points) {
        result.push({ x: point.x, y: point.y, index: index++, block: blockIndex });
      }
    }
  });
  return result;
}

export function designWidth(design: Design): number {
  return design.bounds.maxX - design.bounds.minX;
}

export function designHeight(design: Design): number {
  return design.bounds.maxY - design.bounds.minY;
}
