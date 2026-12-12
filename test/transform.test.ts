import { describe, expect, it } from "vitest";
import {
  IDENTITY_TRANSFORM,
  normalizeTransform,
  transformDesign,
  transformPoint,
} from "../src/renderer/src/lib/transform";
import type { Design } from "../src/renderer/src/lib/formats/types";

const design: Design = {
  name: "test",
  format: "PES",
  stitchCount: 3,
  bounds: { minX: 0, minY: 0, maxX: 20, maxY: 10 },
  blocks: [
    {
      color: "#ff0000",
      runs: [
        {
          trimBefore: false,
          points: [
            { x: 0, y: 0 },
            { x: 20, y: 0 },
            { x: 20, y: 10 },
          ],
        },
      ],
    },
  ],
};

describe("design transforms", () => {
  it("uses the PES/SVG y-down convention for rotation", () => {
    expect(transformPoint({ x: 10, y: 0 }, { ...IDENTITY_TRANSFORM, rotation: 90 })).toEqual({
      x: 0,
      y: 10,
    });
    expect(transformPoint({ x: 10, y: 0 }, { ...IDENTITY_TRANSFORM, flipY: true })).toEqual({
      x: 10,
      y: 0,
    });
    expect(transformPoint({ x: 10, y: 4 }, { ...IDENTITY_TRANSFORM, flipY: true })).toEqual({
      x: 10,
      y: -4,
    });
  });

  it("applies scale, rotation and mirror in the documented order", () => {
    const transform = normalizeTransform({
      scale: 2,
      rotation: 90,
      flipX: true,
      flipY: false,
    });
    expect(transformPoint({ x: 10, y: 0 }, transform)).toEqual({ x: 0, y: 20 });
  });

  it("transforms all runs and recomputes bounds without losing colours", () => {
    const transformed = transformDesign(design, {
      ...IDENTITY_TRANSFORM,
      flipX: true,
      scale: 2,
    });
    expect(transformed.blocks[0]!.color).toBe("#ff0000");
    expect(transformed.stitchCount).toBe(3);
    expect(transformed.bounds).toEqual({ minX: -40, minY: 0, maxX: 0, maxY: 20 });
    expect(transformed.blocks[0]!.runs[0]!.points[1]).toEqual({ x: -40, y: 0 });
  });

  it("normalises rotation and scale for persisted jobs", () => {
    expect(normalizeTransform({ rotation: 450, scale: 0.01 })).toMatchObject({
      rotation: 90,
      scale: 0.1,
    });
  });
});
