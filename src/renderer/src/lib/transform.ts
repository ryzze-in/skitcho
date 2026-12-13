import type { Bounds, ColorBlock, Design, Point, StitchRun } from "./formats/types";
import { boundsOf } from "./formats/types";

/**
 * User-controlled transformations. The PP1/PES coordinate system has +Y
 * pointing down (like SVG), so a positive rotation is clockwise on screen.
 * The order is fixed and visible in the UI: scale, rotate, mirror.
 */
export interface DesignTransform {
  scale: number;
  rotation: number; // degrees, normalized to 0/90/180/270 by the UI
  flipX: boolean;
  flipY: boolean;
}

export const IDENTITY_TRANSFORM: DesignTransform = {
  scale: 1,
  rotation: 0,
  flipX: false,
  flipY: false,
};

export function normalizeTransform(
  transform: Partial<DesignTransform> | null | undefined,
): DesignTransform {
  const scale =
    typeof transform?.scale === "number" && Number.isFinite(transform.scale)
      ? Math.max(0.1, Math.min(8, transform.scale))
      : 1;
  const rotation =
    typeof transform?.rotation === "number" && Number.isFinite(transform.rotation)
      ? ((transform.rotation % 360) + 360) % 360
      : 0;
  return {
    scale,
    rotation,
    flipX: Boolean(transform?.flipX),
    flipY: Boolean(transform?.flipY),
  };
}

export function transformPoint(point: Point, transform: DesignTransform): Point {
  let x = point.x * transform.scale;
  let y = point.y * transform.scale;

  if (transform.rotation !== 0) {
    const radians = (transform.rotation * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const rx = x * cos - y * sin;
    const ry = x * sin + y * cos;
    x = rx;
    y = ry;
  }

  if (transform.flipX) x = -x;
  if (transform.flipY) y = -y;

  return {
    x: Math.round(x) || 0,
    y: Math.round(y) || 0,
  };
}

export function transformDesign(design: Design, transform: DesignTransform): Design {
  const blocks: ColorBlock[] = design.blocks.map((block) => ({
    ...block,
    runs: block.runs.map(
      (run): StitchRun => ({
        trimBefore: run.trimBefore,
        points: run.points.map((point) => transformPoint(point, transform)),
      }),
    ),
  }));
  const bounds: Bounds = boundsOf(blocks);
  const stitchCount = blocks.reduce(
    (total, block) => total + block.runs.reduce((n, run) => n + run.points.length, 0),
    0,
  );
  return {
    ...design,
    blocks,
    bounds,
    stitchCount,
  };
}

export function transformLabel(
  transform: DesignTransform,
  t: (key: string) => string = (key) => key,
): string {
  const parts: string[] = [];
  if (Math.abs(transform.scale - 1) > 0.001) {
    parts.push(`${Math.round(transform.scale * 100)} %`);
  }
  if (transform.rotation !== 0) parts.push(`${transform.rotation}°`);
  if (transform.flipX) parts.push(t("H mirrored"));
  if (transform.flipY) parts.push(t("V mirrored"));
  return parts.length > 0 ? parts.join(" · ") : t("Original");
}
