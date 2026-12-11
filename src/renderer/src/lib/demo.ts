import type { ColorBlock, Design, Point, StitchRun } from "./formats/types";
import { boundsOf } from "./formats/types";

function rotate(point: Point, angle: number): Point {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: point.x * c - point.y * s, y: point.x * s + point.y * c };
}

function petalRun(angle: number, length: number, width: number, wobble: number): StitchRun {
  const points: Point[] = [];
  const steps = 30;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = length * t;
    const y = Math.sin(Math.PI * t) * width + Math.sin(t * 13 + wobble) * 3;
    points.push(rotate({ x, y }, angle));
  }
  for (let i = steps; i >= 0; i--) {
    const t = i / steps;
    const x = length * t;
    const y = -Math.sin(Math.PI * t) * width + Math.sin(t * 11 + wobble) * 2;
    points.push(rotate({ x, y }, angle));
  }
  return { points, trimBefore: false };
}

function ring(radius: number, colorSteps: number, offset = 0): StitchRun {
  const points: Point[] = [];
  for (let i = 0; i <= colorSteps; i++) {
    const angle = offset + (i / colorSteps) * Math.PI * 2;
    const r = radius + Math.sin(angle * 9) * 5;
    points.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  }
  return { points, trimBefore: false };
}

function leaf(angle: number): StitchRun[] {
  const runs: StitchRun[] = [];
  for (let n = 0; n < 4; n++) {
    const points: Point[] = [];
    const length = 210 - n * 11;
    const width = 62 - n * 9;
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const x = -80 + length * t;
      const y = Math.sin(Math.PI * t) * width;
      points.push(rotate({ x, y: y - 80 }, angle + 0.25));
    }
    for (let i = 18; i >= 0; i--) {
      const t = i / 18;
      const x = -80 + length * t;
      const y = -Math.sin(Math.PI * t) * width;
      points.push(rotate({ x, y: y - 80 }, angle + 0.25));
    }
    runs.push({ points, trimBefore: n > 0 });
  }
  return runs;
}

/** A colourful floral demo that exercises multi-colour progress and preview. */
export function createDemoDesign(): Design {
  const petalColors: ColorBlock[] = [];
  const angles = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
  const roseRuns: StitchRun[] = [];
  const orangeRuns: StitchRun[] = [];
  angles.forEach((angle, index) => {
    for (let layer = 0; layer < 4; layer++) {
      roseRuns.push(petalRun(angle, 330 - layer * 26, 72 - layer * 9, index + layer));
    }
    for (let layer = 0; layer < 3; layer++) {
      orangeRuns.push(petalRun(angle + Math.PI / 8, 190 - layer * 20, 54 - layer * 8, layer));
    }
  });

  petalColors.push({
    color: "#e8607a",
    label: "Rose",
    runs: roseRuns,
  });
  petalColors.push({
    color: "#f2a23c",
    label: "Orange",
    runs: orangeRuns,
  });
  petalColors.push({
    color: "#f4d34a",
    label: "Gelb",
    runs: [ring(84, 90), ring(58, 70, 0.2), ring(34, 50, 0.5)],
  });
  petalColors.push({
    color: "#4aa96c",
    label: "Blattgrün",
    runs: [...leaf(Math.PI * 0.38), ...leaf(Math.PI * 0.62)],
  });

  const bounds = boundsOf(petalColors);
  const stitchCount = petalColors.reduce(
    (total, block) => total + block.runs.reduce((n, run) => n + run.points.length, 0),
    0,
  );
  return {
    name: "Demo-Blume",
    format: "DEMO",
    blocks: petalColors,
    stitchCount,
    bounds,
  };
}
