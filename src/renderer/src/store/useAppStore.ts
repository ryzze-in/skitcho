import { useMemo } from "react";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import {
  BluetoothUnavailableError,
  SkitchService,
  PairingError,
  randomUuid,
  uuidFromString,
  uuidToString,
} from "../lib/ble/SkitchService";
import { SimulatorService } from "../lib/ble/SimulatorService";
import type { MachineDriver } from "../lib/ble/MachineDriver";
import {
  EMPTY_PATTERN_INFO,
  EMPTY_PROGRESS,
  MachineStatus,
  NO_ERROR,
  canAdjustStitch,
  canMaskTrace,
  canResume,
  canStart,
  canUpload,
  errorHelp,
  isBusyStatus,
  type MachineInfo,
  type PatternInfo,
  type SewingProgress,
} from "../lib/machine";
import {
  designToPen,
  threadBlockAt,
  type PenData,
} from "../lib/formats/pen";
import type { Design } from "../lib/formats/types";
import { readDesign } from "../lib/formats/read";
import {
  FRAME_70,
  FRAME_100,
  clampOffset,
  computePlacement,
  designFitsFrame,
  frameSizeOf,
} from "../lib/layout";
import { createDemoDesign } from "../lib/demo";
import {
  IDENTITY_TRANSFORM,
  normalizeTransform,
  transformDesign,
  type DesignTransform,
} from "../lib/transform";
import {
  clearStoredJob,
  loadStoredJob,
  saveStoredJob,
  type StoredJob,
} from "../lib/storage";

export type ConnectionState = "disconnected" | "connecting" | "connected";
export type Mode = "ble" | "sim" | null;
export type UploadState = "idle" | "uploading" | "done";
export type ToastKind = "info" | "success" | "error";

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

export interface DeviceChoice {
  deviceId: string;
  deviceName: string;
}

interface AppState {
  initialized: boolean;
  appVersion: string;
  mode: Mode;
  connection: ConnectionState;
  deviceLabel: string;
  machineInfo: MachineInfo | null;
  status: number;
  machineError: number;
  patternInfo: PatternInfo;
  progress: SewingProgress;
  patternUuid: string | null;
  foreignPattern: boolean;

  /** The effective (transformed) design shown on screen and sent to the machine. */
  design: Design | null;
  /** Original file geometry before the user's transform. */
  sourceDesign: Design | null;
  transform: DesignTransform;
  pen: PenData | null;
  fileName: string | null;
  fileSize: number;
  frame: number;
  offsetX: number;
  offsetY: number;
  uploadState: UploadState;
  uploadProgress: number;

  busy: boolean;
  pickerOpen: boolean;
  pickerSelecting: boolean;
  pickerDevices: DeviceChoice[];
  connectionError: string | null;
  toast: Toast | null;
  showHelp: boolean;
  showPauseHelp: boolean;

  init: () => void;
  connectBle: () => Promise<void>;
  startSimulator: () => Promise<void>;
  disconnect: () => Promise<void>;
  selectDevice: (deviceId: string) => void;
  cancelPicker: () => void;

  loadDesignBytes: (bytes: Uint8Array, fileName: string) => void;
  loadDemoDesign: () => void;
  setFrame: (frame: number) => void;
  setOffset: (x: number, y: number) => void;
  centerDesign: () => void;
  toggleMirror: (axis: "x" | "y") => void;
  rotateDesign: (degrees: number) => void;
  scaleDesign: (factor: number) => void;
  resetDesignTransform: () => void;

  uploadDesign: () => Promise<void>;
  startMaskTrace: () => Promise<void>;
  startSewing: () => Promise<void>;
  pause: () => Promise<void>;
  resumeSewing: () => Promise<void>;
  pressMachineButton: () => Promise<void>;
  adjustStitch: (delta: number) => Promise<void>;
  clearError: () => Promise<void>;
  refreshMachine: () => Promise<void>;

  notify: (kind: ToastKind, message: string) => void;
  dismissToast: () => void;
  setShowHelp: (open: boolean) => void;
  setShowPauseHelp: (open: boolean) => void;
  simulateError: (code: number) => void;
}

let driver: MachineDriver | null = null;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let pollToken = 0;
let pollPaused = false;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let lastJob: StoredJob | null = null;
let pickerCancelled = false;
let initialised = false;
let pollFailures = 0;
let intentionalDisconnect = false;

function humanizeError(error: unknown): string {
  if (error instanceof PairingError) return error.message;
  if (error instanceof BluetoothUnavailableError) return error.message;
  if (error instanceof Error) {
    if (error.name === "NotFoundError") {
      return "Keine Skitch ausgewählt. Bitte Bluetooth-Taste am Gerät lange drücken und erneut suchen.";
    }
    if (error.name === "NetworkError") {
      return "Die Bluetooth-Verbindung ist fehlgeschlagen. Ist die Skitch eingeschaltet und in Reichweite?";
    }
    if (/cancel|abgebrochen/i.test(error.message)) {
      return "Verbindung abgebrochen.";
    }
    return error.message;
  }
  return "Unbekannter Fehler.";
}

function stopPoll(): void {
  pollToken += 1;
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
}

function schedulePoll(callback: () => void, delay: number): void {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = setTimeout(callback, delay);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const useAppStore = create<AppState>((set, get) => {
  const notify = (kind: ToastKind, message: string): void => {
    if (toastTimer) clearTimeout(toastTimer);
    const toast = { id: Date.now(), kind, message };
    set({ toast });
    toastTimer = setTimeout(() => {
      if (get().toast?.id === toast.id) set({ toast: null });
    }, 5200);
  };

  const startPolling = (): void => {
    stopPoll();
    const token = pollToken;
    pollFailures = 0;

    const tick = async (): Promise<void> => {
      if (token !== pollToken || !driver) return;
      if (pollPaused) {
        schedulePoll(tick, 400);
        return;
      }
      try {
        const state = await driver.getMachineState();
        set({ status: state.status, machineError: state.error, connectionError: null });
        pollFailures = 0;

        if (
          state.status === MachineStatus.Sewing ||
          state.status === MachineStatus.Pause ||
          state.status === MachineStatus.Stop ||
          state.status === MachineStatus.SewingInterruption ||
          state.status === MachineStatus.ColorChangeWait ||
          state.status === MachineStatus.SewingWait ||
          state.status === MachineStatus.SewingComplete
        ) {
          const progress = await driver.getProgress();
          set({ progress });
        }

        const needsPatternInfo =
          (state.status === MachineStatus.SewingWait ||
            state.status === MachineStatus.MaskTraceComplete ||
            state.status === MachineStatus.SewingComplete) &&
          get().patternInfo.totalStitches === 0;
        if (needsPatternInfo) {
          const patternInfo = await driver.getPatternInfo();
          if (patternInfo.totalStitches > 0) {
            set({ patternInfo, uploadState: "done" });
          }
        }

        const active =
          state.status === MachineStatus.Sewing ||
          state.status === MachineStatus.MaskTracing ||
          state.status === MachineStatus.SewingDataReceive ||
          state.status === MachineStatus.HoopAvoidanceInProgress;
        const hidden = typeof document !== "undefined" && document.visibilityState === "hidden";
        schedulePoll(tick, hidden ? 3000 : active ? 700 : 1500);
      } catch (error) {
        pollFailures += 1;
        if (!driver?.connected || pollFailures >= 2) {
          stopPoll();
          set({
            connection: "disconnected",
            mode: null,
            connectionError: humanizeError(error),
            busy: false,
          });
          driver = null;
        } else {
          schedulePoll(tick, 1200);
        }
      }
    };

    schedulePoll(tick, 400);
  };

  const adoptLoadedJob = (): void => {
    if (!lastJob) return;
    try {
      const transform = normalizeTransform(lastJob.transform);
      const design = transformDesign(lastJob.design, transform);
      const pen = designToPen(design).pen;
      set({
        sourceDesign: lastJob.design,
        transform,
        design,
        pen,
        fileName: lastJob.fileName,
        fileSize: 0,
        frame: lastJob.frame,
        offsetX: lastJob.offsetX,
        offsetY: lastJob.offsetY,
      });
    } catch {
      lastJob = null;
    }
  };

  const applyDesignTransform = (nextTransform: DesignTransform): boolean => {
    const state = get();
    if (!state.sourceDesign) return false;
    if (state.uploadState === "uploading") {
      notify("error", "Bitte warte, bis die laufende Übertragung abgeschlossen ist.");
      return false;
    }
    const jobInProgress =
      state.progress.currentStitch > 0 && state.status !== MachineStatus.SewingComplete;
    if (
      isBusyStatus(state.status) ||
      state.status === MachineStatus.MaskTraceLockWait ||
      state.status === MachineStatus.MaskTracing ||
      jobInProgress
    ) {
      notify(
        "error",
        "Die Ausrichtung kann während eines laufenden Auftrags nicht geändert werden. Übertrage das Design danach neu.",
      );
      return false;
    }

    const transform = normalizeTransform(nextTransform);
    const design = transformDesign(state.sourceDesign, transform);
    if (!designFitsFrame(design.bounds, FRAME_100)) {
      notify("error", "Das transformierte Design passt nicht mehr in den 100-mm-Rahmen.");
      return false;
    }
    const frame = designFitsFrame(design.bounds, state.frame) ? state.frame : FRAME_100;
    const offset = clampOffset(design, state.offsetX, state.offsetY, frame);
    const pen = designToPen(design).pen;
    const wasUploaded = state.uploadState === "done";
    set({
      design,
      transform,
      pen,
      frame,
      offsetX: offset.x,
      offsetY: offset.y,
      uploadState: "idle",
      uploadProgress: 0,
    });
    if (wasUploaded) {
      notify("info", "Ausrichtung geändert. Bitte das Design erneut übertragen.");
    }
    return true;
  };

  const afterConnect = async (mode: Mode, info: MachineInfo): Promise<void> => {
    set({
      mode,
      connection: "connected",
      deviceLabel: driver?.deviceLabel ?? "Brother Skitch",
      machineInfo: info,
      pickerOpen: false,
      pickerSelecting: false,
      busy: false,
      connectionError: null,
    });

    const activeDriver = driver;
    if (activeDriver) {
      activeDriver.onDisconnect(() => {
        if (intentionalDisconnect || driver !== activeDriver) return;
        stopPoll();
        driver = null;
        set({
          mode: null,
          connection: "disconnected",
          machineInfo: null,
          status: MachineStatus.Unknown,
          machineError: NO_ERROR,
          patternInfo: { ...EMPTY_PATTERN_INFO },
          progress: { ...EMPTY_PROGRESS },
          pickerOpen: false,
          pickerSelecting: false,
          busy: false,
          connectionError: "Die Bluetooth-Verbindung zur Skitch wurde getrennt.",
        });
        notify("error", "Die Verbindung zur Skitch wurde getrennt.");
      });
    }

    const state = await driver!.getMachineState();
    const patternInfo = await driver!.getPatternInfo();
    const progress = await driver!.getProgress();
    let uuid: Uint8Array | null = null;
    try {
      uuid = await driver!.getPatternUuid();
    } catch {
      uuid = null;
    }
    const uuidString = uuid ? uuidToString(uuid) : null;
    const machineHasPattern = patternInfo.totalStitches > 0 || Boolean(uuid);

    let restoreJob: StoredJob | null = null;
    if (uuidString && lastJob && lastJob.uuid === uuidString) {
      restoreJob = lastJob;
    }
    if (restoreJob && (!get().design || get().fileName === restoreJob.fileName)) {
      try {
        const transform = normalizeTransform(restoreJob.transform);
        const design = transformDesign(restoreJob.design, transform);
        const pen = designToPen(design).pen;
        set({
          sourceDesign: restoreJob.design,
          transform,
          design,
          pen,
          fileName: restoreJob.fileName,
          frame: restoreJob.frame,
          offsetX: restoreJob.offsetX,
          offsetY: restoreJob.offsetY,
          uploadState: "done",
          foreignPattern: false,
          patternUuid: uuidString,
          patternInfo,
          progress,
          status: state.status,
          machineError: state.error,
        });
        notify(
          "info",
          state.status === MachineStatus.Sewing
            ? "Laufender Auftrag wiederhergestellt. Live-Vorschau aktiv."
            : "Letzter Auftrag wiederhergestellt.",
        );
      } catch {
        lastJob = null;
        set({ uploadState: "idle", patternUuid: uuidString, foreignPattern: machineHasPattern });
      }
    } else {
      set({
        patternUuid: uuidString,
        patternInfo,
        progress,
        status: state.status,
        machineError: state.error,
        foreignPattern: machineHasPattern,
        uploadState: "idle",
      });
      if (machineHasPattern) {
        notify(
          "info",
          "Auf der Skitch ist ein anderes Design geladen. Eine neue Übertragung ersetzt es.",
        );
      }
    }

    if (!get().design) adoptLoadedJob();
    startPolling();
  };

  return {
    initialized: false,
    appVersion: "0.1.0",
    mode: null,
    connection: "disconnected",
    deviceLabel: "Brother Skitch",
    machineInfo: null,
    status: MachineStatus.Unknown,
    machineError: NO_ERROR,
    patternInfo: { ...EMPTY_PATTERN_INFO },
    progress: { ...EMPTY_PROGRESS },
    patternUuid: null,
    foreignPattern: false,

    design: null,
    sourceDesign: null,
    transform: { ...IDENTITY_TRANSFORM },
    pen: null,
    fileName: null,
    fileSize: 0,
    frame: FRAME_70,
    offsetX: 0,
    offsetY: 0,
    uploadState: "idle",
    uploadProgress: 0,

    busy: false,
    pickerOpen: false,
    pickerSelecting: false,
    pickerDevices: [],
    connectionError: null,
    toast: null,
    showHelp: false,
    showPauseHelp: false,

    init: () => {
      if (initialised) return;
      initialised = true;
      lastJob = loadStoredJob();
      adoptLoadedJob();
      const api = typeof window !== "undefined" ? window.skitcho : undefined;
      if (api) {
        api.bluetooth.onDevices((devices: DeviceChoice[]) => {
          set({ pickerDevices: devices });
        });
        void api.version().then((appVersion: string) => set({ appVersion }));
      }
      set({ initialized: true });
    },

    notify,

    dismissToast: () => set({ toast: null }),

    connectBle: async () => {
      const current = get();
      if (current.connection === "connecting") return;
      if (driver) {
        intentionalDisconnect = true;
        await driver.disconnect().catch(() => undefined);
        intentionalDisconnect = false;
        driver = null;
      }
      stopPoll();
      pickerCancelled = false;
      driver = new SkitchService();
      if (!SkitchService.available()) {
        set({
          mode: null,
          connection: "disconnected",
          connectionError: new BluetoothUnavailableError().message,
        });
        driver = null;
        return;
      }
      set({
        mode: "ble",
        connection: "connecting",
        pickerOpen: Boolean(window.skitcho?.bluetooth),
        pickerSelecting: false,
        pickerDevices: [],
        connectionError: null,
        busy: true,
      });
      try {
        const info = await driver.connect();
        await afterConnect("ble", info);
      } catch (error) {
        if (driver) await driver.disconnect().catch(() => undefined);
        driver = null;
        set({
          mode: null,
          connection: "disconnected",
          pickerOpen: false,
          pickerSelecting: false,
          busy: false,
          connectionError: pickerCancelled ? null : humanizeError(error),
        });
        if (!pickerCancelled) notify("error", humanizeError(error));
        pickerCancelled = false;
      }
    },

    startSimulator: async () => {
      if (driver) {
        intentionalDisconnect = true;
        await driver.disconnect().catch(() => undefined);
        intentionalDisconnect = false;
      }
      stopPoll();
      driver = new SimulatorService();
      set({
        mode: "sim",
        connection: "connecting",
        pickerOpen: false,
        connectionError: null,
        busy: true,
      });
      try {
        const info = await driver.connect();
        await afterConnect("sim", info);
        if (!get().design) {
          get().loadDemoDesign();
        }
        notify("info", "Demo-Modus aktiv. Die Bedienelemente sind voll funktionsfähig.");
      } catch (error) {
        driver = null;
        set({
          connection: "disconnected",
          mode: null,
          busy: false,
          connectionError: humanizeError(error),
        });
      }
    },

    disconnect: async () => {
      stopPoll();
      intentionalDisconnect = true;
      try {
        if (driver) await driver.disconnect().catch(() => undefined);
      } finally {
        intentionalDisconnect = false;
      }
      driver = null;
      set({
        mode: null,
        connection: "disconnected",
        machineInfo: null,
        status: MachineStatus.Unknown,
        machineError: NO_ERROR,
        patternInfo: { ...EMPTY_PATTERN_INFO },
        progress: { ...EMPTY_PROGRESS },
        patternUuid: null,
        foreignPattern: false,
        uploadState: "idle",
        uploadProgress: 0,
        pickerOpen: false,
        pickerSelecting: false,
        busy: false,
      });
    },

    selectDevice: (deviceId: string) => {
      set({ pickerSelecting: true });
      window.skitcho?.bluetooth.select(deviceId);
    },

    cancelPicker: () => {
      pickerCancelled = true;
      window.skitcho?.bluetooth.cancel();
      set({ pickerOpen: false, pickerSelecting: false, busy: false, connection: "disconnected", mode: null });
    },

    loadDesignBytes: (bytes: Uint8Array, fileName: string) => {
      if (get().uploadState === "uploading") {
        notify("error", "Bitte warte, bis die laufende Übertragung abgeschlossen ist.");
        return;
      }
      try {
        const design = readDesign(bytes, fileName);
        const fits100 = designFitsFrame(design.bounds, FRAME_100);
        if (!fits100) {
          notify(
            "error",
            `Das Design ist zu groß (${(design.bounds.maxX - design.bounds.minX) / 10} × ${
              (design.bounds.maxY - design.bounds.minY) / 10
            } mm). Maximal 100 × 100 mm.`,
          );
          return;
        }
        const frame = designFitsFrame(design.bounds, FRAME_70) ? FRAME_70 : FRAME_100;
        const { pen } = designToPen(design);
        set({
          design,
          sourceDesign: design,
          transform: { ...IDENTITY_TRANSFORM },
          pen,
          fileName,
          fileSize: bytes.length,
          frame,
          offsetX: 0,
          offsetY: 0,
          uploadState: "idle",
          uploadProgress: 0,
          foreignPattern: get().foreignPattern,
        });
        notify(
          "success",
          `${design.name}: ${design.stitchCount.toLocaleString("de-DE")} Stiche, ${
            design.blocks.length
          } Farben geladen.`,
        );
      } catch (error) {
        notify("error", humanizeError(error));
      }
    },

    loadDemoDesign: () => {
      if (get().uploadState === "uploading") {
        notify("error", "Bitte warte, bis die laufende Übertragung abgeschlossen ist.");
        return;
      }
      const design = createDemoDesign();
      const { pen } = designToPen(design);
      set({
        design,
        sourceDesign: design,
        transform: { ...IDENTITY_TRANSFORM },
        pen,
        fileName: "demo-blume.pes",
        fileSize: 0,
        frame: designFitsFrame(design.bounds, FRAME_70) ? FRAME_70 : FRAME_100,
        offsetX: 0,
        offsetY: 0,
        uploadState: "idle",
        uploadProgress: 0,
      });
    },

    setFrame: (frame: number) => {
      const { design, offsetX, offsetY } = get();
      if (!design) return;
      if (!designFitsFrame(design.bounds, frame)) {
        notify("error", "Das Design passt nicht in den ausgewählten Rahmen.");
        return;
      }
      const offset = clampOffset(design, offsetX, offsetY, frame);
      set({ frame, offsetX: offset.x, offsetY: offset.y });
    },

    setOffset: (x: number, y: number) => {
      const { design, frame, uploadState } = get();
      if (!design || uploadState === "uploading") return;
      const offset = clampOffset(design, x, y, frame);
      set({ offsetX: offset.x, offsetY: offset.y });
    },

    centerDesign: () => set({ offsetX: 0, offsetY: 0 }),

    toggleMirror: (axis: "x" | "y") => {
      const transform = get().transform;
      if (axis === "x") {
        applyDesignTransform({ ...transform, flipX: !transform.flipX });
      } else {
        applyDesignTransform({ ...transform, flipY: !transform.flipY });
      }
    },

    rotateDesign: (degrees: number) => {
      const transform = get().transform;
      applyDesignTransform({
        ...transform,
        rotation: ((transform.rotation + degrees) % 360 + 360) % 360,
      });
    },

    scaleDesign: (delta: number) => {
      const transform = get().transform;
      applyDesignTransform({
        ...transform,
        scale: Math.round((transform.scale + delta) * 100) / 100,
      });
    },

    resetDesignTransform: () => {
      applyDesignTransform({ ...IDENTITY_TRANSFORM });
    },

    uploadDesign: async () => {
      const state = get();
      if (!driver || state.connection !== "connected") {
        notify("error", "Bitte zuerst mit der Skitch verbinden.");
        return;
      }
      if (!state.design || !state.pen) {
        notify("error", "Bitte zuerst eine Stickdatei öffnen.");
        return;
      }
      if (!canUpload(state.status)) {
        notify("error", "In diesem Zustand kann kein Design übertragen werden.");
        return;
      }
      if (!designFitsFrame(state.design.bounds, state.frame)) {
        notify("error", "Das Design passt nicht in den aktuellen Rahmen.");
        return;
      }

      const placement = computePlacement(
        state.design,
        state.offsetX,
        state.offsetY,
        state.frame,
      );
      const uuid = randomUuid();
      pollPaused = true;
      set({ uploadState: "uploading", uploadProgress: 0, busy: true });
      try {
        await driver.upload(state.pen, placement.layout, uuid, (progress) => {
          set({ uploadProgress: Math.round(progress * 100) });
        });
        const machineState = await driver.getMachineState();
        const patternInfo = await driver.getPatternInfo();
        const progress = await driver.getProgress();
        const uuidString = uuidToString(uuid);
        lastJob = {
          version: 2,
          uuid: uuidString,
          fileName: state.fileName ?? "design.pes",
          design: state.sourceDesign ?? state.design,
          transform: state.transform,
          frame: state.frame,
          offsetX: state.offsetX,
          offsetY: state.offsetY,
          uploadedAt: Date.now(),
        };
        saveStoredJob(lastJob);
        set({
          uploadState: "done",
          uploadProgress: 100,
          busy: false,
          patternUuid: uuidString,
          foreignPattern: false,
          patternInfo,
          progress,
          status: machineState.status,
          machineError: machineState.error,
        });
        notify("success", "Design übertragen. Als Nächstes den Rahmen prüfen.");
      } catch (error) {
        set({ uploadState: "idle", busy: false });
        notify("error", humanizeError(error));
      } finally {
        pollPaused = false;
      }
    },

    startMaskTrace: async () => {
      const state = get();
      if (!driver) return;
      if (!canMaskTrace(state.status, state.progress.currentStitch > 0)) {
        notify("error", "Die Rahmenprüfung ist in diesem Zustand nicht möglich.");
        return;
      }
      set({ busy: true });
      try {
        const wasSim = state.mode === "sim";
        await driver.startMaskTrace();
        const machineState = await driver.getMachineState();
        set({ status: machineState.status, machineError: machineState.error, busy: false });
        notify(
          "info",
          wasSim
            ? "Rahmenprüfung läuft."
            : "Rahmenprüfung gestartet. Bitte am Gerät die Accept-Taste drücken.",
        );
      } catch (error) {
        set({ busy: false });
        notify("error", humanizeError(error));
      }
    },

    startSewing: async () => {
      const state = get();
      if (!driver) return;
      if (!canStart(state.status)) {
        notify("error", "Bitte zuerst Rahmen prüfen und die Maschine vorbereiten.");
        return;
      }
      if (state.patternInfo.totalStitches === 0 && state.uploadState !== "done") {
        notify("error", "Bitte zuerst ein Design auf die Skitch übertragen.");
        return;
      }
      set({ busy: true });
      try {
        await driver.startSewing();
        const machineState = await driver.getMachineState();
        set({ status: machineState.status, machineError: machineState.error, busy: false });
        notify(
          "info",
          state.mode === "sim"
            ? "Der Demo-Stickvorgang startet."
            : "Jetzt am Gerät Start/Pause drücken, um das Sticken zu beginnen.",
        );
      } catch (error) {
        set({ busy: false });
        notify("error", humanizeError(error));
      }
    },

    pause: async () => {
      const state = get();
      if (state.mode === "sim" && driver?.pause) {
        await driver.pause();
        const machineState = await driver.getMachineState();
        set({ status: machineState.status });
        notify("info", "Demo gestoppt. Mit „Weitersticken“ geht es weiter.");
      } else {
        set({ showPauseHelp: true });
      }
    },

    resumeSewing: async () => {
      const state = get();
      if (!driver || !canResume(state.status)) return;
      set({ busy: true });
      try {
        await driver.resumeSewing();
        const machineState = await driver.getMachineState();
        set({ status: machineState.status, busy: false });
        notify(
          "info",
          state.mode === "sim"
            ? "Weitersticken läuft."
            : "Am Gerät Start/Pause drücken, um die Pause zu beenden.",
        );
      } catch (error) {
        set({ busy: false });
        notify("error", humanizeError(error));
      }
    },

    pressMachineButton: async () => {
      if (get().mode === "sim" && driver?.hardwareStartPause) {
        await driver.hardwareStartPause();
        const machineState = await driver.getMachineState();
        set({ status: machineState.status });
      }
    },

    adjustStitch: async (delta: number) => {
      const state = get();
      if (!driver || !canAdjustStitch(state.status, state.progress.currentStitch)) return;
      const target = Math.max(0, Math.min(state.patternInfo.totalStitches || state.pen?.stitches || 0, state.progress.currentStitch + delta));
      try {
        await driver.setStitchIndex(target);
        const progress = await driver.getProgress();
        set({ progress });
        notify("info", `Stichposition auf ${target.toLocaleString("de-DE")} gesetzt.`);
      } catch (error) {
        notify("error", humanizeError(error));
      }
    },

    clearError: async () => {
      if (!driver) return;
      try {
        await driver.clearError();
        const machineState = await driver.getMachineState();
        set({ machineError: machineState.error, status: machineState.status });
        if (machineState.error === NO_ERROR) {
          notify("info", "Fehlermeldung quittiert. Prüfe die Maschine, bevor du weiterstichst.");
        } else {
          notify(
            "info",
            "Die Maschine hält den Fehler noch. Bitte die Ursache beheben und am Gerät die Accept-Taste drücken.",
          );
        }
      } catch (error) {
        notify("error", humanizeError(error));
      }
    },

    refreshMachine: async () => {
      if (!driver) return;
      try {
        const state = await driver.getMachineState();
        const progress = await driver.getProgress();
        set({ status: state.status, machineError: state.error, progress });
      } catch (error) {
        set({ connectionError: humanizeError(error) });
      }
    },

    setShowHelp: (open: boolean) => set({ showHelp: open }),
    setShowPauseHelp: (open: boolean) => set({ showPauseHelp: open }),

    simulateError: (code: number) => {
      if (get().mode !== "sim") return;
      const sim = driver;
      if (sim && "simulateError" in sim && typeof sim.simulateError === "function") {
        sim.simulateError(code);
        set({ machineError: code, status: MachineStatus.SewingInterruption });
        notify("error", "Testfehler ausgelöst: Oberfaden gerissen.");
      }
    },
  };
});

// ---------------------------------------------------------------------------
// Derived selectors
// ---------------------------------------------------------------------------

export function currentPlacement(state: AppState) {
  if (!state.design) return null;
  return computePlacement(state.design, state.offsetX, state.offsetY, state.frame);
}

export function usePlacement() {
  const { design, offsetX, offsetY, frame } = useAppStore(
    useShallow((state) => ({
      design: state.design,
      offsetX: state.offsetX,
      offsetY: state.offsetY,
      frame: state.frame,
    })),
  );
  return useMemo(
    () => (design ? computePlacement(design, offsetX, offsetY, frame) : null),
    [design, offsetX, offsetY, frame],
  );
}

export function machineRecord(state: AppState): number {
  return Math.max(0, state.progress.currentStitch - 1);
}

export function sewnDesignIndex(state: AppState): number {
  if (!state.pen || state.foreignPattern) return 0;
  if (state.status === MachineStatus.SewingComplete) return Number.MAX_SAFE_INTEGER;
  if (state.progress.currentStitch <= 0) return 0;
  const index = Math.min(state.pen.designAt.length - 1, machineRecord(state));
  return state.pen.designAt[Math.max(0, index)] ?? 0;
}

export function totalDesignPoints(state: AppState): number {
  if (!state.pen) return 0;
  return state.pen.designAt[state.pen.designAt.length - 1] ?? 0;
}

export function progressRatio(state: AppState): number {
  const total = state.patternInfo.totalStitches || state.pen?.stitches || 0;
  if (total <= 0) return 0;
  if (state.status === MachineStatus.SewingComplete) return 1;
  return Math.max(0, Math.min(1, state.progress.currentStitch / total));
}

export function currentThreadBlock(state: AppState): number {
  if (!state.pen) return 0;
  const record = machineRecord(state);
  return threadBlockAt(
    state.pen,
    record,
    state.status === MachineStatus.ColorChangeWait,
  );
}

export function remainingSeconds(state: AppState): number | null {
  const totalTime = state.patternInfo.totalTime;
  const currentTime = state.progress.currentTime;
  if (totalTime > 0) {
    if (currentTime > 0 && currentTime <= totalTime) return Math.max(0, totalTime - currentTime);
    const ratio = progressRatio(state);
    if (ratio > 0) return Math.max(0, totalTime * (1 - ratio));
    return totalTime;
  }
  const total = state.patternInfo.totalStitches || state.pen?.stitches || 0;
  const current = state.progress.currentStitch;
  const speed = state.patternInfo.speed || 500;
  if (total > 0 && speed > 0) return Math.max(0, ((total - current) / speed) * 60);
  return null;
}

export function currentStep(state: AppState): number {
  if (state.connection !== "connected") return 1;
  if (state.status === MachineStatus.Initial || state.machineError === 0x72) return 2;
  if (!state.design) return 3;
  if (state.uploadState === "uploading") return 5;
  if (!state.foreignPattern && state.uploadState !== "done") return 4;
  if (state.foreignPattern && state.uploadState !== "done") return 5;
  if (
    state.status === MachineStatus.Idle ||
    state.status === MachineStatus.SewingWait ||
    state.status === MachineStatus.MaskTraceLockWait ||
    state.status === MachineStatus.MaskTracing ||
    state.status === MachineStatus.MaskTraceComplete
  ) {
    if (state.status === MachineStatus.SewingWait && state.progress.currentStitch > 0) return 7;
    return 6;
  }
  if (
    state.status === MachineStatus.Sewing ||
    state.status === MachineStatus.Pause ||
    state.status === MachineStatus.Stop ||
    state.status === MachineStatus.SewingInterruption ||
    state.status === MachineStatus.ColorChangeWait
  ) {
    return 7;
  }
  if (state.status === MachineStatus.SewingComplete) return 8;
  return state.uploadState === "done" ? 6 : 5;
}

export function isSewingActive(state: AppState): boolean {
  return (
    state.status === MachineStatus.Sewing ||
    state.status === MachineStatus.MaskTracing
  );
}

export function hasError(state: AppState): boolean {
  return state.machineError !== NO_ERROR && state.connection === "connected";
}

export function errorDetail(state: AppState) {
  return errorHelp(state.machineError);
}

export function frameLabel(frame: number): string {
  return `${frameSizeOf(frame) / 10} × ${frameSizeOf(frame) / 10} mm`;
}

export function clearLastJob(): void {
  lastJob = null;
  clearStoredJob();
}

export { frameSizeOf, FRAME_70, FRAME_100, uuidFromString };
