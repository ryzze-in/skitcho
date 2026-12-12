import type { Design } from "./formats/types";
import {
  IDENTITY_TRANSFORM,
  normalizeTransform,
  type DesignTransform,
} from "./transform";

const JOB_KEY = "skitcho:last-job:v1";

export interface StoredJob {
  version: 2;
  uuid: string;
  fileName: string;
  /** Untransformed design. The effective design is derived with `transform`. */
  design: Design;
  transform: DesignTransform;
  frame: number;
  offsetX: number;
  offsetY: number;
  uploadedAt: number;
}

export function loadStoredJob(): StoredJob | null {
  try {
    const raw = localStorage.getItem(JOB_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredJob> & { version?: number };
    if (!parsed.design || !parsed.uuid) return null;
    return {
      version: 2,
      uuid: parsed.uuid,
      fileName: parsed.fileName ?? "design.pes",
      design: parsed.design,
      transform: parsed.transform
        ? normalizeTransform(parsed.transform)
        : { ...IDENTITY_TRANSFORM },
      frame: parsed.frame ?? 0,
      offsetX: parsed.offsetX ?? 0,
      offsetY: parsed.offsetY ?? 0,
      uploadedAt: parsed.uploadedAt ?? 0,
    };
  } catch {
    return null;
  }
}

export function saveStoredJob(job: StoredJob): void {
  try {
    localStorage.setItem(JOB_KEY, JSON.stringify(job));
  } catch (error) {
    console.warn("Der letzte Auftrag konnte nicht gespeichert werden.", error);
  }
}

export function clearStoredJob(): void {
  try {
    localStorage.removeItem(JOB_KEY);
  } catch {
    // ignore
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("de-DE").format(Math.round(value));
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "–";
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${rest.toString().padStart(2, "0")}`;
  }
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function formatClock(date: Date): string {
  return new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatMm(units: number): string {
  return `${(units / 10).toLocaleString("de-DE", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} mm`;
}
