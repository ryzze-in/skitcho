import {
  EMPTY_PATTERN_INFO,
  EMPTY_PROGRESS,
  MachineStatus,
  NO_ERROR,
  type MachineInfo,
  type PatternInfo,
  type SewingProgress,
} from "../machine";
import type { PenData } from "../formats/pen";
import type { Layout } from "../layout";
import type { MachineDriver } from "./MachineDriver";
import { tr } from "../../i18n/translations";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A believable local Skitch for demos, development and UI testing. It follows
 * the same state transitions as the real machine (including the physical
 * Accept/Start buttons being represented by timed transitions) and streams
 * synthetic progress through the uploaded PEN records.
 */
export class SimulatorService implements MachineDriver {
  connected = false;
  deviceLabel = "Skitch PP1 · Demo";

  private info: MachineInfo = {
    serialNumber: "SIM-PP1-0001",
    modelNumber: "PP1 (Demo)",
    softwareVersion: "1.00.0",
    bluetoothVersion: 100,
    maxWidth: 1000,
    maxHeight: 1000,
    macAddress: "DE:MO:00:00:00:01",
    serviceCount: 42,
    totalCount: 124_560,
  };

  private status: number = MachineStatus.Idle;
  private error = NO_ERROR;
  private patternInfo: PatternInfo = { ...EMPTY_PATTERN_INFO };
  private progress: SewingProgress = { ...EMPTY_PROGRESS };
  private uuid: Uint8Array | null = null;
  private pen: PenData | null = null;
  private layout: Layout | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;
  private disconnectListeners = new Set<() => void>();
  private communicationListeners = new Set<(busy: boolean) => void>();

  onDisconnect(callback: () => void): () => void {
    this.disconnectListeners.add(callback);
    return () => this.disconnectListeners.delete(callback);
  }

  onCommunication(callback: (busy: boolean) => void): () => void {
    this.communicationListeners.add(callback);
    callback(this.busy);
    return () => this.communicationListeners.delete(callback);
  }

  private setBusy(value: boolean): void {
    this.busy = value;
    for (const listener of this.communicationListeners) listener(value);
  }

  async connect(): Promise<MachineInfo> {
    await sleep(250);
    this.connected = true;
    this.status = MachineStatus.Idle;
    return this.info;
  }

  async disconnect(): Promise<void> {
    this.stopTimer();
    this.connected = false;
    for (const listener of this.disconnectListeners) listener();
  }

  async getMachineInfo(): Promise<MachineInfo> {
    return this.info;
  }

  async getServiceCount(): Promise<{ serviceCount: number; totalCount: number }> {
    return {
      serviceCount: this.info.serviceCount ?? 0,
      totalCount: this.info.totalCount ?? 0,
    };
  }

  async getMachineState(): Promise<{ status: number; error: number; raw: Uint8Array }> {
    return {
      status: this.status,
      error: this.error,
      raw: new Uint8Array([0x00, 0x01, this.status, 0x00, this.error]),
    };
  }

  async getPatternInfo(): Promise<PatternInfo> {
    return { ...this.patternInfo };
  }

  async getProgress(): Promise<SewingProgress> {
    return { ...this.progress };
  }

  async getPatternUuid(): Promise<Uint8Array | null> {
    return this.uuid ? new Uint8Array(this.uuid) : null;
  }

  async deletePattern(): Promise<void> {
    this.patternInfo = { ...EMPTY_PATTERN_INFO };
    this.progress = { ...EMPTY_PROGRESS };
    this.uuid = null;
    this.pen = null;
    if (this.status !== MachineStatus.Sewing) this.status = MachineStatus.Idle;
  }

  async upload(
    pen: PenData,
    layout: Layout,
    uuid: Uint8Array,
    onProgress: (progress: number) => void,
  ): Promise<void> {
    this.setBusy(true);
    this.status = MachineStatus.SewingDataReceive;
    const steps = 18;
    for (let i = 1; i <= steps; i++) {
      await sleep(70);
      onProgress(i / steps);
    }
    this.pen = pen;
    this.layout = layout;
    this.uuid = new Uint8Array(uuid);
    this.progress = { ...EMPTY_PROGRESS };
    this.patternInfo = {
      boundLeft: pen.bounds.minX,
      boundTop: pen.bounds.minY,
      boundRight: pen.bounds.maxX,
      boundBottom: pen.bounds.maxY,
      totalTime: Math.max(1, Math.round(pen.stitches / 8.3)),
      totalStitches: pen.stitches,
      speed: 500,
    };
    this.status = MachineStatus.SewingWait;
    this.setBusy(false);
  }

  async startMaskTrace(): Promise<void> {
    this.status = MachineStatus.MaskTraceLockWait;
    await sleep(900);
    if (!this.connected) return;
    this.status = MachineStatus.MaskTracing;
    await sleep(2200);
    if (!this.connected) return;
    this.status = MachineStatus.MaskTraceComplete;
  }

  async startSewing(): Promise<void> {
    if (!this.pen) throw new Error(tr("No design is loaded on the machine."));
    this.status = MachineStatus.SewingWait;
    await sleep(800);
    if (!this.connected) return;
    this.status = MachineStatus.Sewing;
    this.startTimer();
  }

  async resumeSewing(): Promise<void> {
    if (!this.pen) throw new Error(tr("No design is loaded on the machine."));
    this.status = MachineStatus.Sewing;
    this.startTimer();
  }

  async pause(): Promise<void> {
    this.stopTimer();
    this.status = MachineStatus.Pause;
  }

  async setStitchIndex(index: number): Promise<void> {
    const next = Math.max(0, Math.min(index, this.patternInfo.totalStitches));
    this.progress.currentStitch = next;
    const record = this.pen?.records[Math.max(0, next - 1)];
    if (record && this.layout) {
      this.progress.positionX = record.x + this.layout.moveX;
      this.progress.positionY = record.y + this.layout.moveY;
    }
  }

  async clearError(): Promise<void> {
    this.error = NO_ERROR;
  }

  async readErrorLog(): Promise<Uint8Array> {
    return new Uint8Array();
  }

  private startTimer(): void {
    this.stopTimer();
    this.timer = setInterval(() => {
      if (this.status !== MachineStatus.Sewing || !this.pen) return;
      const total = this.pen.stitches;
      const step = Math.max(1, Math.round(total / 140));
      const next = Math.min(total, this.progress.currentStitch + step);
      this.progress.currentStitch = next;
      this.progress.currentTime = Math.round(
        (next / Math.max(1, total)) * this.patternInfo.totalTime,
      );
      const record = this.pen.records[Math.max(0, next - 1)];
      if (record && this.layout) {
        this.progress.positionX = record.x + this.layout.moveX;
        this.progress.positionY = record.y + this.layout.moveY;
      }
      if (this.progress.currentStitch >= total) {
        this.status = MachineStatus.SewingComplete;
        this.stopTimer();
      }
    }, 250);
  }

  private stopTimer(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** Test/demo helper: pretend the physical Start/Pause button was pressed. */
  async hardwareStartPause(): Promise<void> {
    if (this.status === MachineStatus.SewingWait) {
      this.status = MachineStatus.Sewing;
      this.startTimer();
    } else if (this.status === MachineStatus.Sewing) {
      await this.pause();
    } else if (this.status === MachineStatus.Pause) {
      await this.resumeSewing();
    }
  }

  simulateError(code: number): void {
    this.error = code;
    this.stopTimer();
    this.status = MachineStatus.SewingInterruption;
  }

  simulateComplete(): void {
    if (!this.pen) return;
    this.stopTimer();
    this.progress.currentStitch = this.pen.stitches;
    this.status = MachineStatus.SewingComplete;
  }
}
