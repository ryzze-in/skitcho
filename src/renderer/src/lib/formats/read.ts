import {
  DEFAULT_COLORS,
  JEF_PALETTE,
  PEC_PALETTE,
  paletteColor,
  rgbToHex,
} from "./palettes";
import { boundsOf, type ColorBlock, type Design, type Point } from "./types";
import { tr } from "../../i18n/translations";

const JUMPS_FOR_TRIM = 3;

interface WorkingBlock {
  runs: Point[][];
  trims: boolean[];
}

class Builder {
  blocks: WorkingBlock[] = [{ runs: [], trims: [] }];
  pos: Point = { x: 0, y: 0 };
  jumped = true;
  trim = false;
  jumps = 0;
  ended = false;
  notes: string[] = [];

  stitch(dx: number, dy: number): void {
    const from = { x: this.pos.x, y: this.pos.y };
    this.pos = { x: this.pos.x + dx, y: this.pos.y + dy };
    const block = this.blocks[this.blocks.length - 1]!;
    if (this.jumped || block.runs.length === 0) {
      block.runs.push([from]);
      block.trims.push(this.trim || this.jumps >= JUMPS_FOR_TRIM);
      this.jumped = false;
    }
    this.trim = false;
    this.jumps = 0;
    block.runs[block.runs.length - 1]!.push({ x: this.pos.x, y: this.pos.y });
  }

  jump(dx: number, dy: number): void {
    this.pos = { x: this.pos.x + dx, y: this.pos.y + dy };
    this.jumped = true;
    this.jumps += 1;
  }

  cut(): void {
    this.jumped = true;
    this.trim = true;
  }

  colorChange(): void {
    this.blocks.push({ runs: [], trims: [] });
    this.jumped = true;
    this.trim = false;
    this.jumps = 0;
  }

  split(): void {
    this.blocks.push({ runs: [], trims: [] });
    this.jumped = true;
  }

  finish(colors: string[], needsEnd: boolean): ColorBlock[] {
    if (needsEnd && !this.ended) {
      this.note(
        tr("The file ends without an end marker. The design may be incomplete."),
      );
    }
    const result: ColorBlock[] = [];
    this.blocks.forEach((block, index) => {
      const runs: { points: Point[]; trimBefore: boolean }[] = [];
      let carry = false;
      block.runs.forEach((run, runIndex) => {
        if (run.length >= 2) {
          runs.push({
            points: run,
            trimBefore: block.trims[runIndex] || carry,
          });
          carry = false;
        } else {
          carry = carry || block.trims[runIndex] || false;
        }
      });
      if (runs.length === 0) return;
      const color = colors[index] ?? DEFAULT_COLORS[index % DEFAULT_COLORS.length]!;
      const tuple =
        PEC_PALETTE.find(
          (entry) => paletteColor(entry) === color && entry[3] !== "Unbekannt",
        ) ?? PEC_PALETTE.find((entry) => paletteColor(entry) === color);
      result.push({ color, label: tuple?.[3], runs });
    });
    return result;
  }

  note(text: string): void {
    if (!this.notes.includes(text)) this.notes.push(text);
  }
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return new TextDecoder("ascii")
    .decode(bytes.subarray(start, start + length))
    .replace(/\0.*$/s, "")
    .trim();
}

function readU16LE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] ?? 0) | ((bytes[offset + 1] ?? 0) << 8);
}

function readI32LE(bytes: Uint8Array, offset: number): number {
  const value =
    (bytes[offset] ?? 0) |
    ((bytes[offset + 1] ?? 0) << 8) |
    ((bytes[offset + 2] ?? 0) << 16) |
    ((bytes[offset + 3] ?? 0) << 24);
  return value | 0;
}

function signed7(byte: number): number {
  return byte > 63 ? byte - 128 : byte;
}

function signed12(value: number): number {
  const v = value & 0xfff;
  return v > 0x7ff ? v - 0x1000 : v;
}

function hasBoxOffset(data: Uint8Array, offset: number): boolean {
  if (offset + 4 > data.length) return false;
  if ((data[offset]! & 0x80) === 0 || (data[offset + 2]! & 0x80) === 0) return false;
  const left = -signed12(((data[offset]! << 8) | data[offset + 1]!) & 0xffff);
  const top = -signed12(((data[offset + 2]! << 8) | data[offset + 3]!) & 0xffff);
  let x = 0;
  let y = 0;
  let minX = Infinity;
  let minY = Infinity;
  let k = offset + 4;
  while (k < data.length) {
    const v1 = data[k]!;
    if (v1 === 0xff) break;
    if (v1 === 0xfe && data[k + 1] === 0xb0) {
      k += 3;
      continue;
    }
    const delta = [0, 0];
    for (let axis = 0; axis < 2; axis++) {
      const b = data[k];
      if (b === undefined) return false;
      if (b & 0x80) {
        const b2 = data[k + 1];
        if (b2 === undefined) return false;
        delta[axis] = signed12((b << 8) | b2);
        k += 2;
      } else {
        delta[axis] = signed7(b);
        k += 1;
      }
    }
    x += delta[0]!;
    y += delta[1]!;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
  }
  return (
    Number.isFinite(minX) &&
    Math.abs(minX - left) <= 2 &&
    Math.abs(minY - top) <= 2
  );
}

function makeDesign(
  name: string,
  format: string,
  blocks: ColorBlock[],
  notes: string[] = [],
): Design {
  const bounds = boundsOf(blocks);
  const stitchCount = blocks.reduce(
    (total, block) => total + block.runs.reduce((n, run) => n + run.points.length, 0),
    0,
  );
  if (stitchCount === 0) {
    throw new Error(tr("The embroidery file contains no stitches."));
  }
  return {
    name: name || "Unbenannt",
    format,
    blocks,
    stitchCount,
    bounds,
  };
}

function readPesThreadTable(data: Uint8Array): string[] {
  const version = ascii(data, 4, 4);
  const steps =
    version === "0050" || version === "0055" || version === "0056"
      ? [24, 24]
      : version === "0060" || version === "0070"
        ? [36, 24]
        : version === "0080"
          ? [38, 26]
          : version === "0090"
            ? [14, 30, 34]
            : version === "0100"
              ? [14, 38, 34]
              : null;
  if (!steps) return [];
  let offset = 16; // magic (8) + PEC pointer (4) + four bytes
  const readString = (): string | null => {
    if (offset >= data.length) return null;
    const length = data[offset]!;
    if (offset + 1 + length > data.length) return null;
    const value = new TextDecoder("latin1").decode(
      data.subarray(offset + 1, offset + 1 + length),
    );
    offset += 1 + length;
    return value;
  };
  const readU16 = (): number | null => {
    if (offset + 2 > data.length) return null;
    const value = data[offset]! | (data[offset + 1]! << 8);
    offset += 2;
    return value;
  };

  try {
    for (let i = 0; i < 5; i++) if (readString() === null) return [];
    for (let i = 0; i < steps.length; i++) {
      offset += steps[i]!;
      if (i + 1 < steps.length && readString() === null) return [];
    }
    for (let i = 0; i < 3; i++) {
      if (readU16() !== 0) return [];
    }
    const count = readU16();
    if (!count) return [];
    const colors: string[] = [];
    for (let i = 0; i < Math.min(count, 256); i++) {
      if (readString() === null) return colors;
      if (offset + 3 > data.length) return colors;
      const rgb = data.subarray(offset, offset + 3);
      offset += 3 + 5;
      colors.push(rgbToHex(rgb[0]!, rgb[1]!, rgb[2]!));
      if (readString() === null) return colors; // name
      if (readString() === null) return colors; // brand
      if (readString() === null) return colors; // line
    }
    return colors;
  } catch {
    return [];
  }
}

/**
 * Read a PEC block. `start` points at the "LA:" label (the three bytes before
 * the label are not part of the header), matching pyembroidery's reader.
 */
function readPec(
  data: Uint8Array,
  start: number,
  format = "PEC",
  threadTable: string[] = [],
): Design {
  const labelAt = start + 3;
  const name = ascii(data, labelAt, 16);
  const ccAt = labelAt + 16 + 0xf + 2 + 0xc;
  if (ccAt >= data.length) throw new Error(tr("PEC header is incomplete."));
  const colorChanges = data[ccAt]!;
  const countColors = Math.max(1, Math.min(256, colorChanges + 1));
  const paletteIndices: number[] = [];
  for (let i = 0; i < countColors; i++) {
    paletteIndices.push((data[ccAt + 1 + i] ?? 0) % PEC_PALETTE.length);
  }

  let colors: string[];
  if (threadTable.length >= countColors) {
    colors = threadTable.slice(0, countColors);
  } else if (threadTable.length > 0) {
    const byIndex = new Map<number, string>();
    let next = 0;
    colors = paletteIndices.map((index) => {
      const existing = byIndex.get(index);
      if (existing) return existing;
      const color =
        threadTable[next++] ??
        paletteColor(PEC_PALETTE[index]!);
      byIndex.set(index, color);
      return color;
    });
  } else {
    colors = paletteIndices.map((index) => paletteColor(PEC_PALETTE[index]!));
  }

  let offset = ccAt + 1 + countColors + (0x1d0 - colorChanges);
  offset += 3; // stitch block length
  offset += 0x0b;
  if (hasBoxOffset(data, offset)) offset += 4;

  const builder = new Builder();
  while (offset < data.length) {
    const v1 = data[offset]!;
    if (v1 === 0xff) {
      builder.ended = true;
      break;
    }
    const v2Initial = data[offset + 1];
    if (v2Initial === undefined) break;
    if (v1 === 0xfe && v2Initial === 0xb0) {
      offset += 3;
      builder.colorChange();
      continue;
    }

    let jump = false;
    let trim = false;
    let x: number;
    let v2 = v2Initial;

    if (v1 & 0x80) {
      trim = (v1 & 0x20) !== 0;
      jump = (v1 & 0x10) !== 0;
      x = signed12((v1 << 8) | v2);
      offset += 2;
      const next = data[offset];
      if (next === undefined) break;
      v2 = next;
    } else {
      x = signed7(v1);
      offset += 1;
    }

    let y: number;
    if (v2 & 0x80) {
      trim = trim || (v2 & 0x20) !== 0;
      jump = jump || (v2 & 0x10) !== 0;
      const v3 = data[offset + 1];
      if (v3 === undefined) break;
      y = signed12((v2 << 8) | v3);
      offset += 2;
    } else {
      y = signed7(v2);
      offset += 1;
    }

    if (trim) builder.cut();
    if (jump || trim) builder.jump(x, y);
    else builder.stitch(x, y);
  }

  return makeDesign(name, format, builder.finish(colors, true), builder.notes);
}

export function readPes(data: Uint8Array): Design {
  if (ascii(data, 0, 4) !== "#PES") throw new Error(tr("This is not a PES file."));
  const offset = readI32LE(data, 8);
  if (offset <= 0 || offset >= data.length) {
    throw new Error(tr("PES header has an invalid PEC pointer."));
  }
  return readPec(data, offset, "PES", readPesThreadTable(data));
}

export function readPecFile(data: Uint8Array): Design {
  if (ascii(data, 0, 4) === "#PEC") return readPec(data, 8, "PEC");
  return readPec(data, 0, "PEC");
}

const DST_DEFAULT = DEFAULT_COLORS;

function readDst(data: Uint8Array): Design {
  if (data.length < 512) throw new Error(tr("The DST file is too short."));
  const header = new TextDecoder("latin1").decode(data.subarray(0, 512));
  let name = "";
  const headerColors: string[] = [];
  for (const rawLine of header.split(/[\r\n]+/)) {
    const line = rawLine.trim();
    if (line.startsWith("LA:")) name = line.slice(3).trim();
    if (line.startsWith("TC:")) {
      for (const token of line.slice(3).split(",")) {
        const hex = token.trim().replace(/^#/, "");
        if (/^[0-9a-f]{6}$/i.test(hex)) {
          headerColors.push(`#${hex.toLowerCase()}`);
        }
      }
    }
  }

  const bit = (byte: number, pos: number) => (byte >> pos) & 1;
  const builder = new Builder();
  let thread = 0;
  const colors: string[] = [headerColors[0] ?? DST_DEFAULT[0]!];

  for (let i = 512; i + 2 < data.length; i += 3) {
    const b0 = data[i]!;
    const b1 = data[i + 1]!;
    const b2 = data[i + 2]!;
    const dx =
      bit(b2, 2) * 81 -
      bit(b2, 3) * 81 +
      bit(b1, 2) * 27 -
      bit(b1, 3) * 27 +
      bit(b0, 2) * 9 -
      bit(b0, 3) * 9 +
      bit(b1, 0) * 3 -
      bit(b1, 1) * 3 +
      bit(b0, 0) -
      bit(b0, 1);
    const dy = -(
      bit(b2, 5) * 81 -
      bit(b2, 4) * 81 +
      bit(b1, 5) * 27 -
      bit(b1, 4) * 27 +
      bit(b0, 5) * 9 -
      bit(b0, 4) * 9 +
      bit(b1, 7) * 3 -
      bit(b1, 6) * 3 +
      bit(b0, 7) -
      bit(b0, 6)
    );

    if ((b2 & 0xf3) === 0xf3) {
      builder.ended = true;
      break;
    }
    if ((b2 & 0xc3) === 0xc3) {
      builder.colorChange();
      builder.jump(dx, dy);
      thread += 1;
      colors.push(headerColors[thread] ?? DST_DEFAULT[thread % DST_DEFAULT.length]!);
    } else if ((b2 & 0x83) === 0x83) {
      builder.jump(dx, dy);
    } else {
      builder.stitch(dx, dy);
    }
  }

  return makeDesign(name, "DST", builder.finish(colors, true), builder.notes);
}

function readExpLike(
  data: Uint8Array,
  jumpCode: number,
  colors: string[],
  format: string,
): Design {
  const s8 = (byte: number) => (byte << 24) >> 24;
  const builder = new Builder();
  let offset = 0;
  while (offset + 1 < data.length) {
    const b0 = data[offset]!;
    const b1 = data[offset + 1]!;
    offset += 2;
    if (b0 !== 0x80) {
      builder.stitch(s8(b0), -s8(b1));
      continue;
    }
    if (b1 === 0x10) {
      builder.ended = true;
      break;
    }
    if (offset + 1 >= data.length) break;
    const x = s8(data[offset]!);
    const y = -s8(data[offset + 1]!);
    offset += 2;
    switch (b1) {
      case 0x80:
        builder.cut();
        break;
      case 0x01:
        builder.colorChange();
        if (x !== 0 || y !== 0) builder.jump(x, y);
        break;
      case 0x02:
        if (jumpCode === 0x02) builder.jump(x, y);
        else builder.stitch(x, y);
        break;
      case 0x04:
        builder.jump(x, y);
        break;
      default:
        builder.note(`Unbekannter Befehl 0x${b1.toString(16).padStart(2, "0")} in der Datei.`);
        return makeDesign(
          "",
          format,
          builder.finish(colors, jumpCode === 0x02),
          builder.notes,
        );
    }
  }
  return makeDesign("", format, builder.finish(colors, jumpCode === 0x02), builder.notes);
}

function readJef(data: Uint8Array): Design {
  if (data.length < 128) throw new Error(tr("The JEF file is too short."));
  const offset = readI32LE(data, 0);
  if (offset <= 0 || offset >= data.length) {
    throw new Error(tr("The JEF file has an invalid data pointer."));
  }
  const colorCount = Math.max(0, Math.min(256, readI32LE(data, 24)));
  const colors: string[] = [];
  for (let i = 0; i < colorCount; i++) {
    const index = readI32LE(data, 116 + i * 4);
    const entry = JEF_PALETTE[Math.abs(index) % JEF_PALETTE.length]!;
    colors.push(paletteColor(entry));
  }
  return readExpLike(data.subarray(offset), 0x02, colors, "JEF");
}

function readExp(data: Uint8Array): Design {
  return readExpLike(data, 0x04, [], "EXP");
}

export function readDesign(data: Uint8Array, fileName: string): Design {
  const extension = fileName.toLowerCase().split(".").pop() ?? "";
  let design: Design;
  switch (extension) {
    case "pes":
      design = readPes(data);
      break;
    case "pec":
      design = readPecFile(data);
      break;
    case "dst":
      design = readDst(data);
      break;
    case "exp":
      design = readExp(data);
      break;
    case "jef":
      design = readJef(data);
      break;
    case "phx":
    case "phc":
      throw new Error(
        tr("PHX/PHC is a proprietary Brother format. Please export as PES."),
      );
    default:
      throw new Error(
        tr("Unsupported format. Skitcho reads PES, PEC, DST, EXP and JEF."),
      );
  }
  return { ...design, name: design.name || fileName.replace(/\.[^.]+$/, "") };
}

export { rgbToHex };
