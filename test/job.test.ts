import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { composeItems, arrangeItems, centerItems, createDesignItem } from "../src/renderer/src/lib/job";
import { readDesign } from "../src/renderer/src/lib/formats/read";
import { IDENTITY_TRANSFORM } from "../src/renderer/src/lib/transform";

const fixture = (name: string) =>
  readDesign(new Uint8Array(readFileSync(join(__dirname, "fixtures", name))), name);

function twoItems() {
  return [
    createDesignItem("a", "eins.pes", 100, fixture("sample.pes"), 0, 0),
    createDesignItem("b", "zwei.pes", 100, fixture("sample.dst"), 300, 0),
  ];
}

describe("multi-design jobs", () => {
  it("composes items at their hoop offsets and keeps block metadata", () => {
    const job = composeItems(twoItems());
    expect(job.design.blocks).toHaveLength(4);
    expect(job.design.blocks[0]!.itemId).toBe("a");
    expect(job.design.blocks[0]!.key).toBe("a:0");
    expect(job.design.blocks[2]!.itemId).toBe("b");
    expect(job.design.bounds.maxX - job.design.bounds.minX).toBeGreaterThan(160);
    expect(job.design.stitchCount).toBe(18);
  });

  it("reorders colour blocks independently of the design order", () => {
    const natural = composeItems(twoItems());
    const reordered = composeItems(twoItems(), [
      "b:1",
      "b:0",
      "a:1",
      "a:0",
    ]);
    expect(reordered.blockOrder).toEqual(["b:1", "b:0", "a:1", "a:0"]);
    expect(reordered.design.blocks[0]!.itemId).toBe("b");
    expect(reordered.design.stitchCount).toBe(natural.design.stitchCount);
  });

  it("keeps item centres when composing absolute placements", () => {
    const items = twoItems();
    const job = composeItems(items);
    const first = job.design.blocks.filter((block) => block.itemId === "a");
    const second = job.design.blocks.filter((block) => block.itemId === "b");
    const boundsOf = (blocks: typeof first) => {
      const xs = blocks.flatMap((block) =>
        block.runs.flatMap((run) => run.points.map((point) => point.x)),
      );
      return { min: Math.min(...xs), max: Math.max(...xs) };
    };
    expect((boundsOf(first).min + boundsOf(first).max) / 2).toBeCloseTo(0, 0);
    expect((boundsOf(second).min + boundsOf(second).max) / 2).toBeCloseTo(300, 0);
  });

  it("arranges multiple items within the frame", () => {
    const small = [
      createDesignItem("a", "a.pes", 0, fixture("sample.pes")),
      createDesignItem("b", "b.pes", 0, fixture("sample.pes")),
    ];
    const arranged = arrangeItems(small, 0);
    expect(arranged.fits).toBe(true);
    const job = composeItems(arranged.items);
    expect(job.design.bounds.minX).toBeGreaterThanOrEqual(-350);
    expect(job.design.bounds.maxX).toBeLessThanOrEqual(350);
    expect(job.design.bounds.minY).toBeGreaterThanOrEqual(-350);
    expect(job.design.bounds.maxY).toBeLessThanOrEqual(350);
  });

  it("centres the complete arrangement without changing relative positions", () => {
    const items = twoItems().map((item) => ({ ...item, offsetX: item.offsetX + 200 }));
    const centered = centerItems(items);
    const job = composeItems(centered);
    expect((job.design.bounds.minX + job.design.bounds.maxX) / 2).toBeCloseTo(0, 0);
    expect(centered[1]!.offsetX - centered[0]!.offsetX).toBe(300);
    expect(centered[0]!.transform).toEqual(IDENTITY_TRANSFORM);
  });
});
