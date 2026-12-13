import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readDesign } from "../src/renderer/src/lib/formats/read";
import { decodePen, designToPen } from "../src/renderer/src/lib/formats/pen";
import { computePlacement, layoutPayload } from "../src/renderer/src/lib/layout";
import { errorHelp, NO_ERROR, statusInfo } from "../src/renderer/src/lib/machine";
import { formatDuration } from "../src/renderer/src/lib/storage";

const fixture = (name: string) =>
  new Uint8Array(readFileSync(join(__dirname, "fixtures", name)));

describe("PES reader", () => {
  it("reads stitches, colours and bounds from a real pyembroidery PES", () => {
    const design = readDesign(fixture("sample.pes"), "sample.pes");
    expect(design.format).toBe("PES");
    expect(design.blocks.length).toBe(2);
    expect(design.blocks[0]!.color).toBe("#0b3d91");
    expect(design.blocks[1]!.color).toBe("#000000");
    expect(design.stitchCount).toBeGreaterThanOrEqual(7);
    expect(design.bounds.minX).toBeGreaterThanOrEqual(0);
    expect(design.bounds.maxX).toBeGreaterThanOrEqual(160);
    expect(design.bounds.maxY).toBeGreaterThanOrEqual(180);
    expect(design.blocks[0]!.runs.length).toBeGreaterThan(0);
  });

  it("rejects non-PES data with a useful error", () => {
    expect(() => readDesign(new Uint8Array([1, 2, 3]), "broken.pes")).toThrow(/PES/);
  });
});

describe("DST reader", () => {
  it("reads a DST exported by pyembroidery", () => {
    const design = readDesign(fixture("sample.dst"), "sample.dst");
    expect(design.format).toBe("DST");
    expect(design.blocks.length).toBeGreaterThanOrEqual(1);
    expect(design.stitchCount).toBeGreaterThanOrEqual(7);
    expect(design.name.length).toBeGreaterThan(0);
  });
});

describe("EXP and JEF readers", () => {
  it.each(["exp", "jef"] as const)("reads a %s exported by pyembroidery", (extension) => {
    const design = readDesign(fixture(`sample.${extension}`), `sample.${extension}`);
    expect(design.format).toBe(extension.toUpperCase());
    expect(design.stitchCount).toBeGreaterThanOrEqual(7);
    expect(design.bounds.maxX).toBeGreaterThan(0);
    expect(design.bounds.maxY).toBeGreaterThan(0);
  });

  it("explains the proprietary PHX format", () => {
    expect(() => readDesign(new Uint8Array(10), "design.phx")).toThrow(/PHX/);
  });
});

describe("PEN encoder", () => {
  it("turns the design into records with a progress mapping", () => {
    const design = readDesign(fixture("sample.pes"), "sample.pes");
    const { pen, counts } = designToPen(design);
    expect(pen.bytes.length % 4).toBe(0);
    expect(pen.stitches).toBeGreaterThan(design.stitchCount);
    expect(pen.records.length).toBe(pen.stitches);
    expect(pen.designAt).toHaveLength(pen.records.length);
    expect(pen.blocks.length).toBe(2);
    expect(pen.blocks[0]!.block).toBe(0);
    expect(pen.blocks[1]!.block).toBe(1);
    expect(pen.blocks[1]!.start).toBeGreaterThan(0);
    expect(pen.designAt[0]).toBeGreaterThan(0);
    expect(pen.designAt[pen.designAt.length - 1]).toBe(design.stitchCount);
    expect(pen.designAt).toEqual([...pen.designAt].sort((a, b) => a - b));
    expect(counts.at(-1)).toBe(design.stitchCount);
    expect(decodePen(pen.bytes)).toEqual(pen.records);
    expect(pen.bounds.minX).toBeLessThanOrEqual(pen.bounds.maxX);
    expect(pen.bounds.minY).toBeLessThanOrEqual(pen.bounds.maxY);
    expect(pen.records.some((record) => record.xFlags === 5)).toBe(true);
    expect(pen.records.some((record) => record.xFlags === 3)).toBe(true);
  });
});

describe("layout", () => {
  it("centres a design in a 70 mm frame", () => {
    const design = readDesign(fixture("sample.pes"), "sample.pes");
    const placement = computePlacement(design, 0, 0, 0);
    expect(placement.layout.frame).toBe(0);
    expect(placement.layout.topLeftX + placement.layout.bottomRightX).toBe(0);
    expect(placement.layout.topLeftY + placement.layout.bottomRightY).toBe(0);
    const payload = layoutPayload(placement.layout);
    const view = new DataView(payload.buffer);
    expect(view.getInt16(0, true)).toBe(placement.layout.moveX);
    expect(view.getInt16(4, true)).toBe(100);
    expect(payload[11]).toBe(0);
  });
});

describe("machine helpers", () => {
  it("provides actionable error text in English and German", () => {
    expect(errorHelp(NO_ERROR)).toBeNull();
    expect(errorHelp(0x60)?.rollback).toBe(6);
    expect(errorHelp(0x60)?.category).toBe("Upper thread");
    expect(errorHelp(0x60, "de")?.category).toBe("Oberfaden");
    expect(errorHelp(0x60)?.causes?.length).toBeGreaterThan(2);
    expect(errorHelp(0x72)?.informational).toBe(true);
    expect(errorHelp(0x11)?.category).toBe("Machine");
    expect(errorHelp(0x11, "de")?.category).toBe("Maschine");
    expect(errorHelp(0x99)?.causes?.length).toBeGreaterThan(0);
    expect(errorHelp(0x99)?.title).toBeTruthy();
  });

  it("labels known states and formats durations", () => {
    expect(statusInfo(0x30).label).toBe("Sewing");
    expect(statusInfo(0x30, "de").label).toBe("Stickt");
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(3661)).toBe("1:01:01");
  });
});
