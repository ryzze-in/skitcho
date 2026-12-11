import type { Bounds, Design, Point } from "./types";
import { flattenPoints } from "./types";

/**
 * Brother PP1 PEN stream.
 *
 * Four bytes per stitch: absolute X/Y in 0.1 mm, shifted left by three bits,
 * with flags in the low three bits. The protocol and the lock-stitch layout
 * were reverse engineered by the Respira and ZigZag projects (Apache-2.0).
 * This encoder follows ZigZag's more recent, hardware-verified lock-stitch
 * behaviour.
 */
export const MOVE = 0x10;
export const TRIM = 0x20;
export const END = 0x100;

export const FEED = 0x01;
export const CUT = 0x02;
export const COLOR_END = 0x03;
export const DATA_END = 0x05;

const FEED_LENGTH = 50;
const TARGET_LENGTH = 8;
const MAX_POINTS = 5;
const LOCK_SIZE = 7;
const TIE_IN = 3;
const TIE_OFF = 1;
const TIE_OFF_COLOR = 2;

export interface InStitch {
  x: number;
  y: number;
  cmd: number;
  color: number;
}

export interface PenRecord {
  x: number;
  y: number;
  xFlags: number;
  yFlags: number;
}

export interface PenBlock {
  /** First record of this thread. */
  start: number;
  /** Exclusive end record. */
  end: number;
  /** Index of the design's color block. */
  block: number;
}

export interface PenData {
  bytes: Uint8Array;
  records: PenRecord[];
  /** For every record: how many design stitches are reached there. */
  designAt: number[];
  blocks: PenBlock[];
  stitches: number;
  bounds: Bounds;
}

export interface DesignStitches {
  stitches: InStitch[];
  /** For every input stitch: how many flat design points are reached. */
  counts: number[];
}

function jsRound(value: number): number {
  return Math.round(value);
}

/**
 * Flatten the runs into a linear stitch list. A run after the first starts
 * with a MOVE (and TRIM when the file cuts the thread there).
 */
export function designToStitches(design: Design): DesignStitches {
  const stitches: InStitch[] = [];
  const counts: number[] = [];
  let seen = 0;

  design.blocks.forEach((block, blockIndex) => {
    block.runs.forEach((run) => {
      if (run.points.length === 0) return;
      const first = run.points[0]!;
      const isFirstRun = stitches.length === 0;

      if (isFirstRun) {
        seen += 1;
        stitches.push({ x: first.x, y: first.y, cmd: 0, color: blockIndex });
        counts.push(seen);
      } else {
        seen += 1;
        stitches.push({
          x: first.x,
          y: first.y,
          cmd: MOVE | (run.trimBefore ? TRIM : 0),
          color: blockIndex,
        });
        counts.push(seen);
      }

      let lastX = first.x;
      let lastY = first.y;
      for (let i = 1; i < run.points.length; i++) {
        const point = run.points[i]!;
        seen += 1;
        if (jsRound(point.x) === jsRound(lastX) && jsRound(point.y) === jsRound(lastY)) {
          // Drop exact repeats but keep the progress mapping current.
          counts[counts.length - 1] = seen;
          continue;
        }
        stitches.push({ x: point.x, y: point.y, cmd: 0, color: blockIndex });
        counts.push(seen);
        lastX = point.x;
        lastY = point.y;
      }
    });
  });

  return { stitches, counts };
}

function lockDirection(
  stitches: InStitch[],
  index: number,
  ahead: boolean,
): Point {
  let accumulatedX = 0;
  let accumulatedY = 0;
  let bestLength = 0;
  let bestX = 0;
  let bestY = 0;
  const step = ahead ? 1 : -1;
  const maxIterations = ahead
    ? Math.min(MAX_POINTS, stitches.length - index - 1)
    : Math.min(MAX_POINTS, index);
  const currentX = jsRound(stitches[index]!.x);
  const currentY = jsRound(stitches[index]!.y);

  for (let i = 0; i < maxIterations; i++) {
    const stitch = stitches[index + step * (i + 1)];
    if (!stitch) break;
    if ((stitch.cmd & MOVE) !== 0) continue;
    accumulatedX += jsRound(stitch.x) - currentX;
    accumulatedY += jsRound(stitch.y) - currentY;
    const length = Math.sqrt(accumulatedX ** 2 + accumulatedY ** 2);
    if (length > bestLength) {
      bestLength = length;
      bestX = accumulatedX;
      bestY = accumulatedY;
    }
    if (length >= TARGET_LENGTH) {
      return {
        x: (accumulatedX * 8) / length,
        y: (accumulatedY * 8) / length,
      };
    }
  }

  if (bestLength > 0.1) {
    return { x: (bestX * 8) / bestLength, y: (bestY * 8) / bestLength };
  }
  const diagonal = 8 / Math.SQRT2;
  return { x: diagonal, y: diagonal };
}

class PenBuilder {
  bytes: Uint8Array[] = [];
  records: PenRecord[] = [];
  sources: Array<{ input: number; color: number }> = [];
  minX = Infinity;
  minY = Infinity;
  maxX = -Infinity;
  maxY = -Infinity;

  push(
    x: number,
    y: number,
    xFlags: number,
    yFlags: number,
    input: number,
    color: number,
    updateBounds = false,
  ): void {
    const cx = Math.max(-4096, Math.min(4095, x));
    const cy = Math.max(-4096, Math.min(4095, y));
    const xEncoded = ((((cx << 3) & 0xffff) & 0xfff8) | xFlags) & 0xffff;
    const yEncoded = ((((cy << 3) & 0xffff) | yFlags) & 0xffff) >>> 0;
    this.bytes.push(
      new Uint8Array([
        xEncoded & 0xff,
        (xEncoded >> 8) & 0xff,
        yEncoded & 0xff,
        (yEncoded >> 8) & 0xff,
      ]),
    );
    this.records.push({ x: cx, y: cy, xFlags, yFlags });
    this.sources.push({ input, color });
    if (updateBounds) {
      this.minX = Math.min(this.minX, cx);
      this.minY = Math.min(this.minY, cy);
      this.maxX = Math.max(this.maxX, cx);
      this.maxY = Math.max(this.maxY, cy);
    }
  }

  locks(
    x: number,
    y: number,
    direction: Point,
    times: number,
    endFlag: number,
    input: number,
    color: number,
  ): void {
    const dx = (direction.x * LOCK_SIZE) / 8;
    const dy = (direction.y * LOCK_SIZE) / 8;
    for (let i = 0; i < times * 2; i++) {
      const forward = i % 2 === 0;
      this.push(
        jsRound(x + dx * (forward ? 1 : 0)),
        jsRound(y + dy * (forward ? 1 : 0)),
        i + 1 === times * 2 ? endFlag : 0,
        0,
        input,
        color,
      );
    }
  }
}

export function encodeStitches(stitches: InStitch[]): PenData {
  const builder = new PenBuilder();
  const stitchCount = stitches.length;
  let previousX = 0;
  let previousY = 0;
  let i = 0;

  while (i < stitchCount) {
    const stitch = stitches[i]!;
    const x = jsRound(stitch.x);
    const y = jsRound(stitch.y);
    const cmd = stitch.cmd;
    const color = stitch.color;
    const first = i === 0;
    const last = i === stitchCount - 1 || (cmd & END) !== 0;
    const next = stitches[i + 1];
    const colorChange = !last && next !== undefined && next.color !== color;

    if ((cmd & MOVE) === 0) {
      builder.minX = Math.min(builder.minX, x);
      builder.minY = Math.min(builder.minY, y);
      builder.maxX = Math.max(builder.maxX, x);
      builder.maxY = Math.max(builder.maxY, y);
    }

    if ((cmd & MOVE) !== 0) {
      const distance = Math.hypot(x - previousX, y - previousY);

      if (!first && distance > FEED_LENGTH) {
        // Long jump: tie off at the old position, cut, tie in at the new one.
        builder.locks(
          previousX,
          previousY,
          lockDirection(stitches, i - 1, false),
          TIE_OFF,
          0,
          i - 1,
          color,
        );
        builder.push(x, y, 0, FEED | CUT, i, color);
        builder.locks(
          x,
          y,
          lockDirection(stitches, i, true),
          TIE_IN,
          0,
          i,
          color,
        );
        previousX = x;
        previousY = y;
        i += 1;
        continue;
      }

      if (!first && (cmd & (TRIM | MOVE)) !== 0 && (cmd & TRIM) !== 0) {
        // A short move the file explicitly trims: carry the thread, locked at
        // both ends so it can be clipped cleanly.
        builder.locks(
          previousX,
          previousY,
          lockDirection(stitches, i - 1, false),
          TIE_OFF,
          0,
          i - 1,
          color,
        );
        builder.push(x, y, 0, FEED, i, color);
        builder.locks(x, y, lockDirection(stitches, i, true), TIE_IN, 0, i, color);
        previousX = x;
        previousY = y;
        i += 1;
        continue;
      }
    }

    let yFlags = 0;
    if ((cmd & MOVE) !== 0) yFlags |= FEED;
    if ((cmd & TRIM) !== 0) yFlags |= CUT;

    builder.push(x, y, 0, yFlags, i, color, (cmd & MOVE) === 0);
    previousX = x;
    previousY = y;

    if (first) {
      builder.locks(x, y, lockDirection(stitches, i, true), TIE_IN, 0, i, color);
    }

    if (last) {
      builder.locks(
        x,
        y,
        lockDirection(stitches, i, false),
        TIE_OFF,
        DATA_END,
        i,
        color,
      );
    }

    if (colorChange) {
      const nextStitch = next!;
      const nextX = jsRound(nextStitch.x);
      const nextY = jsRound(nextStitch.y);
      const nextIsJump = (nextStitch.cmd & MOVE) !== 0;

      builder.locks(
        x,
        y,
        lockDirection(stitches, i, false),
        TIE_OFF_COLOR,
        COLOR_END,
        i,
        color,
      );

      let nextIndex = i;
      if (nextIsJump) {
        i += 1;
        nextIndex = i;
      }

      if (nextX !== x || nextY !== y) {
        const far = Math.hypot(nextX - x, nextY - y) > FEED_LENGTH;
        builder.push(
          nextX,
          nextY,
          0,
          far ? FEED | CUT : FEED,
          nextIndex,
          nextStitch.color,
        );
      }

      const directionIndex = nextIsJump ? i + 1 : i + 1;
      const safeIndex =
        directionIndex < stitchCount ? directionIndex : i;
      builder.locks(
        nextX,
        nextY,
        lockDirection(stitches, safeIndex, true),
        TIE_IN,
        0,
        nextIndex,
        nextStitch.color,
      );
      previousX = nextX;
      previousY = nextY;
    }

    if ((cmd & END) !== 0) break;
    i += 1;
  }

  const bytes = new Uint8Array(builder.bytes.length * 4);
  builder.bytes.forEach((record, index) => bytes.set(record, index * 4));

  const blocks: PenBlock[] = [];
  builder.sources.forEach((source, index) => {
    const last = blocks[blocks.length - 1];
    if (last && last.block === source.color) {
      last.end = index + 1;
    } else {
      blocks.push({ start: index, end: index + 1, block: source.color });
    }
  });

  const designAt = builder.sources.map((source) => source.input + 1);
  const bounds: Bounds =
    Number.isFinite(builder.minX)
      ? {
          minX: builder.minX,
          minY: builder.minY,
          maxX: builder.maxX,
          maxY: builder.maxY,
        }
      : { minX: 0, minY: 0, maxX: 0, maxY: 0 };

  return {
    bytes,
    records: builder.records,
    designAt,
    blocks,
    stitches: builder.records.length,
    bounds,
  };
}

export function designToPen(design: Design): { pen: PenData; counts: number[] } {
  const flat = designToStitches(design);
  const pen = encodeStitches(flat.stitches);
  // The encoder maps records to input indices; translate those to flat design
  // points so the UI can dim the already-sewn part of the preview.
  pen.designAt = pen.designAt.map((inputIndex) => flat.counts[inputIndex - 1] ?? 0);
  return { pen, counts: flat.counts };
}

export function decodePen(bytes: Uint8Array): PenRecord[] {
  const records: PenRecord[] = [];
  for (let i = 0; i + 3 < bytes.length; i += 4) {
    const xRaw = bytes[i]! | (bytes[i + 1]! << 8);
    const yRaw = bytes[i + 2]! | (bytes[i + 3]! << 8);
    const xs = (xRaw << 16) >> 16;
    const ys = (yRaw << 16) >> 16;
    records.push({
      x: xs >> 3,
      y: ys >> 3,
      xFlags: xRaw & 7,
      yFlags: yRaw & 7,
    });
  }
  return records;
}

/**
 * The color block currently under the needle. Behind a color change the
 * machine reports the next block's first stitch; the nearest block start is
 * used so either side shows the thread the user should load.
 */
export function threadBlockAt(pen: PenData, record: number, changing = false): number {
  if (pen.blocks.length === 0) return 0;
  if (changing && pen.blocks.length > 1) {
    let best = 1;
    let bestDistance = Math.abs(pen.blocks[1]!.start - record);
    for (let i = 2; i < pen.blocks.length; i++) {
      const distance = Math.abs(pen.blocks[i]!.start - record);
      if (distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    }
    return pen.blocks[best]!.block;
  }
  const block = pen.blocks.find((entry) => record >= entry.start && record < entry.end);
  if (block) return block.block;
  if (record >= pen.blocks[pen.blocks.length - 1]!.end) {
    return pen.blocks[pen.blocks.length - 1]!.block;
  }
  return pen.blocks[0]!.block;
}

/** Flat points in drawing order, used by the canvas. */
export function flatDesignPoints(design: Design) {
  return flattenPoints(design);
}
