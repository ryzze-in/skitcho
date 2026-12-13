import type { Bounds, ColorBlock, Design, Point } from "./formats/types";
import { boundsOf } from "./formats/types";
import {
  IDENTITY_TRANSFORM,
  normalizeTransform,
  transformDesign,
  type DesignTransform,
} from "./transform";
import { clampOffset, designFitsFrame, frameSizeOf } from "./layout";
import { tr } from "../i18n/translations";

/** One file inside a job. Offsets are the item centre in hoop coordinates. */
export interface DesignItem {
  id: string;
  fileName: string;
  fileSize: number;
  source: Design;
  transform: DesignTransform;
  offsetX: number;
  offsetY: number;
}

export interface ComposedJob {
  design: Design;
  blockOrder: string[];
}

export function createDesignItem(
  id: string,
  fileName: string,
  fileSize: number,
  source: Design,
  offsetX = 0,
  offsetY = 0,
  transform: DesignTransform = { ...IDENTITY_TRANSFORM },
): DesignItem {
  return {
    id,
    fileName,
    fileSize,
    source,
    transform: normalizeTransform(transform),
    offsetX,
    offsetY,
  };
}

export function itemTransformedDesign(item: DesignItem): Design {
  return transformDesign(item.source, item.transform);
}

export function itemBounds(item: DesignItem): Bounds {
  return itemTransformedDesign(item).bounds;
}

export function clampItemOffset(
  item: DesignItem,
  x: number,
  y: number,
  frame: number,
): { x: number; y: number } {
  const transformed = itemTransformedDesign(item);
  const offset = clampOffset(transformed, x, y, frame);
  return { x: Math.round(offset.x), y: Math.round(offset.y) };
}

export function clampAllItems(items: DesignItem[], frame: number): DesignItem[] {
  return items.map((item) => {
    const offset = clampItemOffset(item, item.offsetX, item.offsetY, frame);
    return { ...item, offsetX: offset.x, offsetY: offset.y };
  });
}

/**
 * Combine all items into one absolute, hoop-centred stitch design. Each item is
 * transformed, then its bounds centre is moved to the item's hoop offset.
 */
export function composeItems(
  items: DesignItem[],
  preferredOrder: string[] = [],
): ComposedJob {
  const blockMap = new Map<string, ColorBlock>();
  const naturalKeys: string[] = [];
  const blocks: ColorBlock[] = [];

  items.forEach((item) => {
    const transformed = itemTransformedDesign(item);
    const centerX = (transformed.bounds.minX + transformed.bounds.maxX) / 2;
    const centerY = (transformed.bounds.minY + transformed.bounds.maxY) / 2;
    const dx = Math.round(item.offsetX - centerX);
    const dy = Math.round(item.offsetY - centerY);

    transformed.blocks.forEach((block, blockIndex) => {
      const key = `${item.id}:${blockIndex}`;
      naturalKeys.push(key);
      const movedRuns = block.runs.map((run) => ({
        trimBefore: run.trimBefore,
        points: run.points.map(
          (point): Point => ({
            x: point.x + dx,
            y: point.y + dy,
          }),
        ),
      }));
      blockMap.set(key, {
        ...block,
        runs: movedRuns,
        key,
        itemId: item.id,
        itemName: item.fileName.replace(/\.[^.]+$/, ""),
        sourceBlockIndex: blockIndex,
      });
    });
  });

  const orderedKeys = preferredOrder.filter((key) => blockMap.has(key));
  for (const key of naturalKeys) {
    if (!orderedKeys.includes(key)) orderedKeys.push(key);
  }
  for (const key of orderedKeys) {
    const block = blockMap.get(key);
    if (block) blocks.push(block);
  }

  const bounds = boundsOf(blocks);
  const stitchCount = blocks.reduce(
    (total, block) => total + block.runs.reduce((n, run) => n + run.points.length, 0),
    0,
  );
  const formats = [...new Set(items.map((item) => item.source.format))];
  const name =
    items.length === 1
      ? items[0]!.source.name
      : items.length > 1
        ? tr("Job of {count} designs", { count: items.length })
        : tr("Empty job");

  return {
    design: {
      name,
      format: formats.length === 1 ? formats[0]! : formats.join("+"),
      blocks,
      stitchCount,
      bounds,
    },
    blockOrder: orderedKeys,
  };
}

export interface Arrangement {
  items: DesignItem[];
  fits: boolean;
}

/**
 * Simple row-flow arrangement. Tries 1..n columns and keeps the first layout
 * that fits inside the frame, with a 5 mm gap around and between items.
 */
export function arrangeItems(items: DesignItem[], frame: number): Arrangement {
  if (items.length === 0) return { items, fits: true };
  const size = frameSizeOf(frame);
  const gap = 50;
  const margin = 35;
  const available = size - margin * 2;
  const sizes = items.map((item) => {
    const bounds = itemBounds(item);
    return {
      width: Math.max(1, bounds.maxX - bounds.minX),
      height: Math.max(1, bounds.maxY - bounds.minY),
    };
  });

  for (let columns = 1; columns <= items.length; columns++) {
    const rows = Math.ceil(items.length / columns);
    const rowWidths: number[] = [];
    const rowHeights: number[] = [];
    let maxRowWidth = 0;
    let totalHeight = 0;
    for (let row = 0; row < rows; row++) {
      const indices = items
        .map((_, index) => index)
        .slice(row * columns, row * columns + columns);
      const width =
        indices.reduce((sum, index) => sum + sizes[index]!.width, 0) +
        gap * Math.max(0, indices.length - 1);
      const height = Math.max(...indices.map((index) => sizes[index]!.height));
      rowWidths.push(width);
      rowHeights.push(height);
      maxRowWidth = Math.max(maxRowWidth, width);
      totalHeight += height;
    }
    totalHeight += gap * Math.max(0, rows - 1);

    if (maxRowWidth <= available && totalHeight <= available) {
      let y = -totalHeight / 2;
      const placed = items.map((item) => ({ ...item }));
      for (let row = 0; row < rows; row++) {
        const start = row * columns;
        const rowItems = items.slice(start, start + columns);
        let x = -rowWidths[row]! / 2;
        rowItems.forEach((item, column) => {
          const index = start + column;
          const currentSize = sizes[index]!;
          const itemCopy = placed[index]!;
          itemCopy.offsetX = Math.round(x + currentSize.width / 2);
          itemCopy.offsetY = Math.round(y + rowHeights[row]! / 2);
          x += currentSize.width + gap;
        });
        y += rowHeights[row]! + gap;
      }
      return { items: placed, fits: true };
    }
  }

  return {
    items: items.map((item, index) => ({
      ...item,
      offsetX: Math.round(((index % 3) - 1) * 250),
      offsetY: Math.round((Math.floor(index / 3) - 0.5) * 250),
    })),
    fits: false,
  };
}

export function centerItems(items: DesignItem[]): DesignItem[] {
  if (items.length === 0) return items;
  const composed = composeItems(items);
  const centerX = (composed.design.bounds.minX + composed.design.bounds.maxX) / 2;
  const centerY = (composed.design.bounds.minY + composed.design.bounds.maxY) / 2;
  return items.map((item) => ({
    ...item,
    offsetX: Math.round(item.offsetX - centerX),
    offsetY: Math.round(item.offsetY - centerY),
  }));
}

export function jobFits(items: DesignItem[], frame: number): boolean {
  if (items.length === 0) return true;
  return designFitsFrame(composeItems(items).design.bounds, frame);
}

export function itemLabel(item: DesignItem): string {
  const colors = item.source.blocks.length;
  return `${item.fileName.replace(/\.[^.]+$/, "")} · ${colors} ${colors === 1 ? "Farbe" : "Farben"}`;
}

export { transformDesign };
