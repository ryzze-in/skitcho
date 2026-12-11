import { describe, expect, it } from "vitest";
import {
  encodeStitches,
  type InStitch,
} from "../src/renderer/src/lib/formats/pen";

function st(x: number, y: number, cmd: number, color: number): InStitch {
  return { x, y, cmd, color };
}

describe("PEN encoder lock stitches", () => {
  it("matches the hand-computed PP1 sequence", () => {
    const input = [st(0, 0, 0, 0), st(10, 0, 0, 0), st(20, 0, 0, 0), st(20, 10, 0, 1)];
    const got = encodeStitches(input).records.map((record) => [
      record.x,
      record.y,
      record.xFlags,
      record.yFlags,
    ]);

    const want: number[][] = [[0, 0, 0, 0]];
    for (let i = 0; i < 3; i++) want.push([7, 0, 0, 0], [0, 0, 0, 0]);
    want.push([10, 0, 0, 0], [20, 0, 0, 0]);
    want.push([13, 0, 0, 0], [20, 0, 0, 0], [13, 0, 0, 0]);
    want.push([20, 0, 3, 0]);
    want.push([20, 10, 0, 1]);
    for (let i = 0; i < 3; i++) want.push([25, 15, 0, 0], [20, 10, 0, 0]);
    want.push([20, 10, 0, 0]);
    want.push([20, 3, 0, 0], [20, 10, 5, 0]);

    expect(got).toEqual(want);
  });

  it("cuts long jumps and keeps the progress mapping monotonic", () => {
    const input = [
      st(0, 0, 0, 0),
      st(10, 0, 0, 0),
      st(100, 0, 0x10, 0),
      st(110, 0, 0, 0),
      st(110, 100, 0x10, 1),
      st(120, 90, 0, 1),
    ];
    const pen = encodeStitches(input);
    expect(pen.records.some((record) => (record.yFlags & 2) !== 0)).toBe(true);
    expect(pen.designAt).toEqual([...pen.designAt].sort((a, b) => a - b));
    expect(pen.designAt.at(-1)).toBe(6);
    expect(pen.blocks).toHaveLength(2);
  });
});
