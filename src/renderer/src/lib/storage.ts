import type { Design } from "./formats/types";
import { getRuntimeLanguage } from "../i18n/translations";
import {
  createDesignItem,
  type DesignItem,
} from "./job";
import {
  IDENTITY_TRANSFORM,
  normalizeTransform,
  type DesignTransform,
} from "./transform";

const JOB_KEY = "skitcho:last-job:v1";
const ITEM_PREFIX = "job-item-";

export interface StoredJob {
  version: 3;
  uuid: string;
  /** Untransformed sources with their individual placement. */
  items: DesignItem[];
  /** Colour block order, keys are `${itemId}:${blockIndex}`. */
  blockOrder: string[];
  frame: number;
  uploadedAt: number;
}

interface LegacyStoredJob {
  version?: number;
  uuid: string;
  fileName?: string;
  design?: Design;
  transform?: DesignTransform;
  frame?: number;
  offsetX?: number;
  offsetY?: number;
  uploadedAt?: number;
}

export function loadStoredJob(): StoredJob | null {
  try {
    const raw = localStorage.getItem(JOB_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredJob> & LegacyStoredJob;
    if (!parsed.uuid) return null;

    if (Array.isArray(parsed.items) && parsed.items.length > 0) {
      const items = parsed.items.map((item, index) =>
        createDesignItem(
          item.id || `${ITEM_PREFIX}${index}`,
          item.fileName || `design-${index + 1}.pes`,
          item.fileSize ?? 0,
          item.source,
          item.offsetX ?? 0,
          item.offsetY ?? 0,
          item.transform ?? { ...IDENTITY_TRANSFORM },
        ),
      );
      return {
        version: 3,
        uuid: parsed.uuid,
        items,
        blockOrder: Array.isArray(parsed.blockOrder) ? parsed.blockOrder : [],
        frame: parsed.frame ?? 0,
        uploadedAt: parsed.uploadedAt ?? 0,
      };
    }

    // v1/v2 stored one already-transformed design and a global offset. For a
    // single item that offset is the item centre, so it maps directly.
    if (parsed.design) {
      const item = createDesignItem(
        `${ITEM_PREFIX}0`,
        parsed.fileName ?? "design.pes",
        0,
        parsed.design,
        parsed.offsetX ?? 0,
        parsed.offsetY ?? 0,
        normalizeTransform(parsed.transform),
      );
      return {
        version: 3,
        uuid: parsed.uuid,
        items: [item],
        blockOrder: [],
        frame: parsed.frame ?? 0,
        uploadedAt: parsed.uploadedAt ?? 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredJob(job: StoredJob): void {
  try {
    localStorage.setItem(JOB_KEY, JSON.stringify(job));
  } catch (error) {
    console.warn("The last job could not be saved.", error);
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

function currentLocale(): string {
  return getRuntimeLanguage() === "de" ? "de-DE" : "en-US";
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat(currentLocale()).format(Math.round(value));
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
  return new Intl.DateTimeFormat(currentLocale(), {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatMm(units: number): string {
  return `${(units / 10).toLocaleString(currentLocale(), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} mm`;
}
