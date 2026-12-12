import type { Bounds, Design } from "./formats/types";

export const FRAME_70 = 0;
export const FRAME_100 = 1;

export interface Layout {
  moveX: number;
  moveY: number;
  sizeX: number;
  sizeY: number;
  rotate: number;
  flip: number;
  frame: number;
  topLeftX: number;
  topLeftY: number;
  bottomRightX: number;
  bottomRightY: number;
  centerX: number;
  centerY: number;
}

export interface Placement {
  layout: Layout;
  frameSize: number;
  /** Design bounds translated into hoop coordinates. */
  bounds: Bounds;
}

export function frameSizeOf(frame: number): number {
  return frame === FRAME_100 ? 1000 : 700;
}

export function designFitsFrame(bounds: Bounds, frame: number): boolean {
  const size = frameSizeOf(frame);
  return (
    bounds.maxX - bounds.minX <= size &&
    bounds.maxY - bounds.minY <= size
  );
}

export function clampOffset(
  design: Design,
  offsetX: number,
  offsetY: number,
  frame: number,
): { x: number; y: number } {
  const size = frameSizeOf(frame);
  const halfWidth = (design.bounds.maxX - design.bounds.minX) / 2;
  const halfHeight = (design.bounds.maxY - design.bounds.minY) / 2;
  const limitX = Math.max(0, size / 2 - halfWidth);
  const limitY = Math.max(0, size / 2 - halfHeight);
  return {
    x: Math.max(-limitX, Math.min(limitX, offsetX)),
    y: Math.max(-limitY, Math.min(limitY, offsetY)),
  };
}

export function computePlacement(
  design: Design,
  offsetX: number,
  offsetY: number,
  frame: number,
): Placement {
  const centerX = (design.bounds.minX + design.bounds.maxX) / 2;
  const centerY = (design.bounds.minY + design.bounds.maxY) / 2;
  const moveX = Math.round(offsetX - centerX);
  const moveY = Math.round(offsetY - centerY);

  return {
    frameSize: frameSizeOf(frame),
    layout: {
      moveX,
      moveY,
      sizeX: 100,
      sizeY: 100,
      rotate: 0,
      flip: 0,
      frame,
      topLeftX: Math.round(design.bounds.minX + moveX),
      topLeftY: Math.round(design.bounds.minY + moveY),
      bottomRightX: Math.round(design.bounds.maxX + moveX),
      bottomRightY: Math.round(design.bounds.maxY + moveY),
      centerX: Math.round(centerX + moveX),
      centerY: Math.round(centerY + moveY),
    },
    bounds: {
      minX: design.bounds.minX + moveX,
      minY: design.bounds.minY + moveY,
      maxX: design.bounds.maxX + moveX,
      maxY: design.bounds.maxY + moveY,
    },
  };
}

/**
 * Placement for a design whose item coordinates are already absolute hoop
 * coordinates. No additional machine move is required.
 */
export function absolutePlacement(design: Design, frame: number): Placement {
  return {
    frameSize: frameSizeOf(frame),
    layout: {
      moveX: 0,
      moveY: 0,
      sizeX: 100,
      sizeY: 100,
      rotate: 0,
      flip: 0,
      frame,
      topLeftX: Math.round(design.bounds.minX),
      topLeftY: Math.round(design.bounds.minY),
      bottomRightX: Math.round(design.bounds.maxX),
      bottomRightY: Math.round(design.bounds.maxY),
      centerX: Math.round((design.bounds.minX + design.bounds.maxX) / 2),
      centerY: Math.round((design.bounds.minY + design.bounds.maxY) / 2),
    },
    bounds: { ...design.bounds },
  };
}

export function layoutPayload(layout: Layout): Uint8Array {
  const payload = new Uint8Array(24);
  const view = new DataView(payload.buffer);
  view.setInt16(0, layout.moveX, true);
  view.setInt16(2, layout.moveY, true);
  view.setInt16(4, layout.sizeX, true);
  view.setInt16(6, layout.sizeY, true);
  view.setInt16(8, layout.rotate, true);
  payload[10] = layout.flip;
  payload[11] = layout.frame;
  view.setInt16(12, layout.topLeftX, true);
  view.setInt16(14, layout.topLeftY, true);
  view.setInt16(16, layout.bottomRightX, true);
  view.setInt16(18, layout.bottomRightY, true);
  view.setInt16(20, layout.centerX, true);
  view.setInt16(22, layout.centerY, true);
  return payload;
}
