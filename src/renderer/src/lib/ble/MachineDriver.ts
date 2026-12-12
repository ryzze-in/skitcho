import type {
  MachineInfo,
  PatternInfo,
  SewingProgress,
} from "../machine";
import type { PenData } from "../formats/pen";
import type { Layout } from "../layout";

export interface MachineDriver {
  readonly connected: boolean;
  readonly deviceLabel: string;
  connect(): Promise<MachineInfo>;
  disconnect(): Promise<void>;
  onDisconnect(callback: () => void): () => void;
  onCommunication(callback: (busy: boolean) => void): () => void;
  getMachineInfo(): Promise<MachineInfo>;
  getServiceCount(): Promise<{ serviceCount: number; totalCount: number }>;
  getMachineState(): Promise<{ status: number; error: number; raw: Uint8Array }>;
  getPatternInfo(): Promise<PatternInfo>;
  getProgress(): Promise<SewingProgress>;
  getPatternUuid(): Promise<Uint8Array | null>;
  deletePattern(): Promise<void>;
  startMaskTrace(): Promise<void>;
  startSewing(): Promise<void>;
  resumeSewing(): Promise<void>;
  setStitchIndex(index: number): Promise<void>;
  clearError(): Promise<void>;
  /** Experimental: raw reply to ERROR_LOG_REPLY (0x1301). */
  readErrorLog(): Promise<Uint8Array>;
  upload(
    pen: PenData,
    layout: Layout,
    uuid: Uint8Array,
    onProgress: (progress: number) => void,
  ): Promise<void>;
  /** Optional software pause. Real hardware only pauses with its own button. */
  pause?(): Promise<void>;
  /** Simulator only: pretend the physical Start/Pause button was pressed. */
  hardwareStartPause?(): Promise<void>;
  /** Simulator only: raise an error to exercise the error panel. */
  simulateError?(code: number): void;
}
