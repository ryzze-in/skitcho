import { useMemo } from "react";
import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";
import {
  BluetoothUnavailableError,
  SkitchService,
  PairingError,
  hex as bytesToHex,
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
  type ErrorContext,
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
  absolutePlacement,
  designFitsFrame,
  frameSizeOf,
} from "../lib/layout";
import { createDemoDesign } from "../lib/demo";
import {
  IDENTITY_TRANSFORM,
  normalizeTransform,
  type DesignTransform,
} from "../lib/transform";
import {
  arrangeItems,
  centerItems,
  clampAllItems,
  clampItemOffset,
  composeItems,
  createDesignItem,
  itemTransformedDesign,
  type DesignItem,
} from "../lib/job";
import {
  clearStoredJob,
  loadStoredJob,
  saveStoredJob,
  type StoredJob,
} from "../lib/storage";
import { autoTranslate, setRuntimeLanguage, tr } from "../i18n/translations";
import {
  applyLanguage,
  applyTheme,
  loadLanguage,
  loadTheme,
  saveLanguage,
  saveTheme,
  type Language,
  type Theme,
} from "../lib/preferences";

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
  theme: Theme;
  language: Language;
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
  machineStateRaw: string | null;
  errorContext: ErrorContext | null;
  errorHistory: ErrorContext[];
  showDiagnostics: boolean;
  deviceErrorLog: string | null;

  /** Combined, absolute design shown on screen and sent to the machine. */
  design: Design | null;
  pen: PenData | null;
  items: DesignItem[];
  selectedItemId: string | null;
  blockOrder: string[];
  fileName: string | null;
  fileSize: number;
  frame: number;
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
  addDesignFiles: (files: Array<{ bytes: Uint8Array; fileName: string }>) => void;
  loadDemoDesign: () => void;
  clearJob: () => void;
  selectDesignItem: (id: string) => void;
  removeDesignItem: (id: string) => void;
  setItemOffset: (id: string, x: number, y: number) => void;
  setFrame: (frame: number) => void;
  centerDesign: () => void;
  arrangeDesigns: () => void;
  toggleMirror: (axis: "x" | "y") => void;
  rotateDesign: (degrees: number) => void;
  setRotation: (degrees: number) => void;
  scaleDesign: (factor: number) => void;
  resetDesignTransform: () => void;
  moveColorBlock: (index: number, delta: number) => void;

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
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  setLanguage: (language: Language) => void;
  setShowDiagnostics: (open: boolean) => void;
  readDeviceErrorLog: () => Promise<void>;
  simulateError: (code: number) => void;
}

setRuntimeLanguage(loadLanguage());
applyLanguage(loadLanguage());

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
      return tr("No Skitch selected. Hold the Bluetooth button and search again.");
    }
    if (error.name === "NetworkError") {
      return tr("Bluetooth connection failed. Is the Skitch switched on and in range?");
    }
    if (/cancel|abgebrochen/i.test(error.message)) {
      return tr("Connection cancelled.");
    }
    return error.message;
  }
  return tr("Unknown error.");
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
    const localized = autoTranslate(message);
    const toast = { id: Date.now(), kind, message: localized };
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
        applyMachineState(state);
        set({ connectionError: null });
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

  const buildErrorContext = (
    machineState: { status: number; error: number; raw: Uint8Array },
    previousStatus: number,
  ): ErrorContext => {
    const state = get();
    const record = Math.max(0, state.progress.currentStitch - 1);
    const threadIndex = state.pen
      ? threadBlockAt(state.pen, record, machineState.status === MachineStatus.ColorChangeWait)
      : 0;
    const thread = state.design?.blocks[threadIndex];
    return {
      timestamp: Date.now(),
      code: machineState.error,
      status: machineState.status,
      previousStatus,
      stitch: state.progress.currentStitch,
      totalStitches: state.patternInfo.totalStitches || state.pen?.stitches || 0,
      positionX: state.progress.positionX,
      positionY: state.progress.positionY,
      threadLabel: thread?.label,
      threadColor: thread?.color,
      model: state.machineInfo?.modelNumber,
      firmware: state.machineInfo?.softwareVersion,
      serial: state.machineInfo?.serialNumber,
      rawState: bytesToHex(machineState.raw),
      mode: state.mode ?? undefined,
    };
  };

  const applyMachineState = (machineState: {
    status: number;
    error: number;
    raw: Uint8Array;
  }): void => {
    const previous = get();
    const shouldRecord =
      machineState.error !== NO_ERROR &&
      (previous.machineError === NO_ERROR || previous.machineError !== machineState.error);
    let errorContext = previous.errorContext;
    let errorHistory = previous.errorHistory;
    if (shouldRecord) {
      errorContext = buildErrorContext(machineState, previous.status);
      errorHistory = [errorContext, ...previous.errorHistory].slice(0, 20);
    }
    set({
      status: machineState.status,
      machineError: machineState.error,
      machineStateRaw: bytesToHex(machineState.raw),
      errorContext,
      errorHistory,
    });
  };

  const recomposeJob = (
    items: DesignItem[],
    blockOrder: string[],
    frame: number,
    selectedItemId: string | null,
    uploadState: UploadState = "idle",
    autoArrangeOnOverflow = false,
  ) => {
    if (items.length === 0) {
      set({
        items: [],
        selectedItemId: null,
        blockOrder: [],
        design: null,
        pen: null,
        fileName: null,
        fileSize: 0,
        uploadState: "idle",
        uploadProgress: 0,
      });
      return null;
    }

    let working = items;
    let composed = composeItems(working, blockOrder);
    if (!designFitsFrame(composed.design.bounds, FRAME_100)) {
      if (!autoArrangeOnOverflow) return null;
      const arranged = arrangeItems(working, FRAME_100);
      if (!arranged.fits) return null;
      working = arranged.items;
      composed = composeItems(working, blockOrder);
      if (!designFitsFrame(composed.design.bounds, FRAME_100)) return null;
    }

    let targetFrame = frame;
    if (!designFitsFrame(composed.design.bounds, targetFrame)) targetFrame = FRAME_100;
    working = clampAllItems(working, targetFrame);
    composed = composeItems(working, blockOrder);

    const selected =
      selectedItemId && working.some((item) => item.id === selectedItemId)
        ? selectedItemId
        : working[working.length - 1]!.id;
    const pen = designToPen(composed.design).pen;
    set({
      items: working,
      selectedItemId: selected,
      blockOrder: composed.blockOrder,
      design: composed.design,
      pen,
      fileName:
        working.length === 1
          ? working[0]!.fileName
          : tr("Job of {count} designs", { count: working.length }),
      fileSize: working.reduce((sum, item) => sum + item.fileSize, 0),
      frame: targetFrame,
      uploadState,
      uploadProgress: uploadState === "done" ? 100 : 0,
    });
    return composed;
  };

  const adoptLoadedJob = (): void => {
    if (!lastJob) return;
    try {
      const composed = recomposeJob(
        lastJob.items,
        lastJob.blockOrder,
        lastJob.frame,
        lastJob.items[0]?.id ?? null,
        "idle",
        true,
      );
      if (!composed) lastJob = null;
    } catch {
      lastJob = null;
    }
  };

  const jobSignature = (items: DesignItem[], blockOrder: string[], frame: number): string =>
    JSON.stringify({
      frame,
      blockOrder,
      items: items.map((item) => ({
        id: item.id,
        offsetX: item.offsetX,
        offsetY: item.offsetY,
        transform: item.transform,
      })),
    });

  const jobCanBeEdited = (): boolean => {
    const state = get();
    if (state.uploadState === "uploading") {
      notify("error", "Bitte warte, bis die laufende Übertragung abgeschlossen ist.");
      return false;
    }
    if (
      isBusyStatus(state.status) ||
      state.status === MachineStatus.MaskTraceLockWait ||
      state.status === MachineStatus.MaskTracing ||
      (state.progress.currentStitch > 0 && state.status !== MachineStatus.SewingComplete)
    ) {
      notify(
        "error",
        "Der Auftrag kann während des Stickens nicht geändert werden. Beende oder pausiere den Auftrag zuerst.",
      );
      return false;
    }
    return true;
  };

  const markJobChanged = (wasUploaded: boolean): void => {
    if (wasUploaded) {
      notify("info", "Auftrag geändert. Bitte das Design erneut übertragen.");
    }
  };

  const appendDesignSources = (
    sources: Array<{ fileName: string; fileSize: number; design: Design }>,
  ): boolean => {
    if (sources.length === 0) return false;
    if (!jobCanBeEdited()) return false;
    const state = get();
    const wasUploaded = state.uploadState === "done";
    const newItems = sources.map((source) =>
      createDesignItem(
        crypto.randomUUID(),
        source.fileName,
        source.fileSize,
        source.design,
      ),
    );
    let next = [...state.items, ...newItems];

    if (state.items.length === 0 && newItems.length > 1) {
      const arranged = arrangeItems(next, FRAME_100);
      if (!arranged.fits) {
        notify(
          "error",
          "Die Designs passen zusammen nicht in den 100-mm-Rahmen. Bitte einzeln hinzufügen und skalieren.",
        );
        return false;
      }
      next = arranged.items;
    } else {
      let index = 0;
      next = next.map((item) => {
        if (!newItems.some((entry) => entry.id === item.id)) return item;
        const offset = clampItemOffset(
          item,
          state.items.length * 70 + index * 70,
          state.items.length * 45 + index * 45,
          state.frame,
        );
        index += 1;
        return { ...item, offsetX: offset.x, offsetY: offset.y };
      });
    }

    const selectedId = newItems[newItems.length - 1]!.id;
    let composed = recomposeJob(next, state.blockOrder, state.frame, selectedId, "idle", true);
    if (!composed) {
      const arranged = arrangeItems(next, FRAME_100);
      if (!arranged.fits) {
        notify(
          "error",
          "Die Designs passen zusammen nicht in den 100-mm-Rahmen. Bitte weniger Designs verwenden oder sie verkleinern.",
        );
        return false;
      }
      composed = recomposeJob(arranged.items, state.blockOrder, FRAME_100, selectedId);
      if (!composed) {
        notify("error", "Die Designs konnten nicht angeordnet werden.");
        return false;
      }
      notify("info", "Designs automatisch im 100-mm-Rahmen angeordnet.");
    }

    markJobChanged(wasUploaded);
    notify(
      "success",
      sources.length === 1
        ? tr("{name} added to the job.", { name: sources[0]!.fileName })
        : tr("{count} designs added to the job.", { count: sources.length }),
    );
    return true;
  };

  const applySelectedTransform = (nextTransform: DesignTransform): boolean => {
    const state = get();
    if (state.items.length === 0 || !jobCanBeEdited()) return false;
    const wasUploaded = state.uploadState === "done";
    const selectedId = state.selectedItemId ?? state.items[state.items.length - 1]!.id;
    const nextItems = state.items.map((item) =>
      item.id === selectedId
        ? { ...item, transform: normalizeTransform(nextTransform) }
        : item,
    );
    const composed = recomposeJob(nextItems, state.blockOrder, state.frame, selectedId);
    if (!composed) {
      notify("error", "Das transformierte Design passt nicht in den 100-mm-Rahmen.");
      return false;
    }
    markJobChanged(wasUploaded);
    return true;
  };

  const emptyJob = (): void => {
    set({
      items: [],
      selectedItemId: null,
      blockOrder: [],
      design: null,
      pen: null,
      fileName: null,
      fileSize: 0,
      uploadState: "idle",
      uploadProgress: 0,
      foreignPattern: get().patternInfo.totalStitches > 0,
    });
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
          connectionError: tr("Connection to the Skitch was lost."),
        });
        notify("error", "Die Verbindung zur Skitch wurde getrennt.");
      });
    }

    const state = await driver!.getMachineState();
    applyMachineState(state);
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

    if (get().items.length === 0) adoptLoadedJob();

    let restoreJob: StoredJob | null = null;
    if (uuidString && lastJob && lastJob.uuid === uuidString) {
      restoreJob = lastJob;
    }
    const currentMatchesJob =
      restoreJob !== null &&
      jobSignature(get().items, get().blockOrder, get().frame) ===
        jobSignature(restoreJob.items, restoreJob.blockOrder, restoreJob.frame);

    if (restoreJob && currentMatchesJob) {
      const composed = recomposeJob(
        restoreJob.items,
        restoreJob.blockOrder,
        restoreJob.frame,
        restoreJob.items[0]?.id ?? null,
        "done",
        true,
      );
      if (composed) {
        set({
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
            ? tr("Running job restored. Live preview active.")
            : tr("Last job restored."),
        );
      } else {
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

    startPolling();
  };

  return {
    initialized: false,
    appVersion: "0.5.0",
    theme: loadTheme(),
    language: loadLanguage(),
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
    machineStateRaw: null,
    errorContext: null,
    errorHistory: [],
    showDiagnostics: false,
    deviceErrorLog: null,

    design: null,
    pen: null,
    items: [],
    selectedItemId: null,
    blockOrder: [],
    fileName: null,
    fileSize: 0,
    frame: FRAME_70,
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
      get().addDesignFiles([{ bytes, fileName }]);
    },

    addDesignFiles: (files: Array<{ bytes: Uint8Array; fileName: string }>) => {
      if (files.length === 0) return;
      const sources: Array<{ fileName: string; fileSize: number; design: Design }> = [];
      for (const file of files) {
        try {
          const design = readDesign(file.bytes, file.fileName);
          if (!designFitsFrame(design.bounds, FRAME_100)) {
            notify(
              "error",
              tr("{name}: The design is too large (max. 100 × 100 mm).", {
                name: file.fileName,
              }),
            );
            continue;
          }
          sources.push({
            fileName: file.fileName,
            fileSize: file.bytes.length,
            design,
          });
        } catch (error) {
          notify("error", `${file.fileName}: ${humanizeError(error)}`);
        }
      }
      if (sources.length > 0) appendDesignSources(sources);
    },

    loadDemoDesign: () => {
      const design = createDemoDesign();
      appendDesignSources([{ fileName: "demo-blume.pes", fileSize: 0, design }]);
    },

    clearJob: () => {
      if (get().uploadState === "uploading") {
        notify("error", "Bitte warte, bis die laufende Übertragung abgeschlossen ist.");
        return;
      }
      if (!jobCanBeEdited()) return;
      emptyJob();
      notify("info", "Auftrag geleert. Das zuletzt übertragene Design bleibt auf der Maschine.");
    },

    selectDesignItem: (id: string) => {
      if (get().items.some((item) => item.id === id)) set({ selectedItemId: id });
    },

    removeDesignItem: (id: string) => {
      if (!jobCanBeEdited()) return;
      const state = get();
      const wasUploaded = state.uploadState === "done";
      const next = state.items.filter((item) => item.id !== id);
      if (next.length === 0) {
        emptyJob();
        markJobChanged(wasUploaded);
        return;
      }
      const nextSelected =
        state.selectedItemId === id ? next[0]!.id : state.selectedItemId;
      let composed = recomposeJob(next, state.blockOrder, state.frame, nextSelected);
      if (!composed) {
        const arranged = arrangeItems(next, FRAME_100);
        if (!arranged.fits) {
          notify("error", "Der verbleibende Auftrag passt nicht in den 100-mm-Rahmen.");
          return;
        }
        composed = recomposeJob(arranged.items, state.blockOrder, FRAME_100, nextSelected);
        if (!composed) {
          notify("error", "Der Auftrag konnte nicht neu berechnet werden.");
          return;
        }
      }
      markJobChanged(wasUploaded);
    },

    setItemOffset: (id: string, x: number, y: number) => {
      if (!jobCanBeEdited()) return;
      const state = get();
      const item = state.items.find((entry) => entry.id === id);
      if (!item) return;
      const offset = clampItemOffset(item, x, y, state.frame);
      if (offset.x === item.offsetX && offset.y === item.offsetY) return;
      const wasUploaded = state.uploadState === "done";
      const next = state.items.map((entry) =>
        entry.id === id ? { ...entry, offsetX: offset.x, offsetY: offset.y } : entry,
      );
      const composed = recomposeJob(next, state.blockOrder, state.frame, id);
      if (!composed) {
        notify("error", "Das Design passt an dieser Position nicht in den Rahmen.");
        return;
      }
      markJobChanged(wasUploaded);
    },

    setFrame: (frame: number) => {
      const state = get();
      if (state.items.length === 0) {
        set({ frame });
        return;
      }
      if (
        state.items.some(
          (item) => !designFitsFrame(itemTransformedDesign(item).bounds, frame),
        )
      ) {
        notify("error", "Mindestens ein Design passt nicht in den ausgewählten Rahmen.");
        return;
      }
      const wasUploaded = state.uploadState === "done";
      const next = clampAllItems(state.items, frame);
      const composed = recomposeJob(next, state.blockOrder, frame, state.selectedItemId);
      if (!composed) {
        notify("error", "Der Auftrag passt nicht in den ausgewählten Rahmen.");
        return;
      }
      markJobChanged(wasUploaded);
    },

    centerDesign: () => {
      if (!jobCanBeEdited()) return;
      const state = get();
      const wasUploaded = state.uploadState === "done";
      const next = clampAllItems(centerItems(state.items), state.frame);
      const composed = recomposeJob(next, state.blockOrder, state.frame, state.selectedItemId);
      if (!composed) {
        notify("error", "Der Auftrag konnte nicht zentriert werden.");
        return;
      }
      markJobChanged(wasUploaded);
    },

    arrangeDesigns: () => {
      if (!jobCanBeEdited() || get().items.length === 0) return;
      const state = get();
      const wasUploaded = state.uploadState === "done";
      let arranged = arrangeItems(state.items, state.frame);
      let targetFrame = state.frame;
      if (!arranged.fits) {
        arranged = arrangeItems(state.items, FRAME_100);
        targetFrame = FRAME_100;
      }
      if (!arranged.fits) {
        notify(
          "error",
          "Die Designs passen nicht gemeinsam in den 100-mm-Rahmen. Bitte einzelne Designs verkleinern oder entfernen.",
        );
        return;
      }
      const composed = recomposeJob(
        clampAllItems(arranged.items, targetFrame),
        state.blockOrder,
        targetFrame,
        state.selectedItemId,
      );
      if (!composed) {
        notify("error", "Die Designs konnten nicht angeordnet werden.");
        return;
      }
      markJobChanged(wasUploaded);
    },

    toggleMirror: (axis: "x" | "y") => {
      const state = get();
      const selected =
        state.items.find((item) => item.id === state.selectedItemId) ?? state.items[0];
      if (!selected) return;
      applySelectedTransform(
        axis === "x"
          ? { ...selected.transform, flipX: !selected.transform.flipX }
          : { ...selected.transform, flipY: !selected.transform.flipY },
      );
    },

    rotateDesign: (degrees: number) => {
      const state = get();
      const selected =
        state.items.find((item) => item.id === state.selectedItemId) ?? state.items[0];
      if (!selected) return;
      applySelectedTransform({
        ...selected.transform,
        rotation: ((selected.transform.rotation + degrees) % 360 + 360) % 360,
      });
    },

    setRotation: (degrees: number) => {
      const state = get();
      const selected =
        state.items.find((item) => item.id === state.selectedItemId) ?? state.items[0];
      if (!selected) return;
      applySelectedTransform({ ...selected.transform, rotation: degrees });
    },

    scaleDesign: (delta: number) => {
      const state = get();
      const selected =
        state.items.find((item) => item.id === state.selectedItemId) ?? state.items[0];
      if (!selected) return;
      applySelectedTransform({
        ...selected.transform,
        scale: Math.round((selected.transform.scale + delta) * 100) / 100,
      });
    },

    resetDesignTransform: () => {
      applySelectedTransform({ ...IDENTITY_TRANSFORM });
    },

    moveColorBlock: (index: number, delta: number) => {
      if (!jobCanBeEdited()) return;
      const state = get();
      const target = index + delta;
      if (!state.design || target < 0 || target >= state.design.blocks.length) return;
      const keys = state.design.blocks.map((block) => block.key).filter(Boolean) as string[];
      if (keys.length !== state.design.blocks.length) return;
      const swapped = [...keys];
      [swapped[index], swapped[target]] = [swapped[target]!, swapped[index]!];
      const wasUploaded = state.uploadState === "done";
      const composed = recomposeJob(
        state.items,
        swapped,
        state.frame,
        state.selectedItemId,
      );
      if (!composed) {
        notify("error", "Die Farbreihenfolge konnte nicht angewendet werden.");
        return;
      }
      markJobChanged(wasUploaded);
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

      const placement = absolutePlacement(state.design, state.frame);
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
          version: 3,
          uuid: uuidString,
          items: state.items,
          blockOrder: state.blockOrder,
          frame: state.frame,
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
      if (state.busy) return;
      const total = state.patternInfo.totalStitches || state.pen?.stitches || 0;
      const target = Math.max(
        0,
        Math.min(total, state.progress.currentStitch + delta),
      );
      if (target === state.progress.currentStitch) {
        notify(
          "info",
          target <= 0
            ? tr("The needle is already at the start of the design.")
            : tr("The needle is already at the end of the design."),
        );
        return;
      }
      set({ busy: true });
      try {
        await driver.setStitchIndex(target);
        const progress = await driver.getProgress();
        set({ progress, busy: false });
        notify(
          "info",
          tr("Stitch position set to {target}.", {
            target: target.toLocaleString(
              get().language === "de" ? "de-DE" : "en-US",
            ),
          }),
        );
      } catch (error) {
        set({ busy: false });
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
        applyMachineState(state);
        const progress = await driver.getProgress();
        set({ progress });
      } catch (error) {
        set({ connectionError: humanizeError(error) });
      }
    },

    setShowHelp: (open: boolean) => set({ showHelp: open }),
    setShowPauseHelp: (open: boolean) => set({ showPauseHelp: open }),

    setTheme: (theme: Theme) => {
      saveTheme(theme);
      applyTheme(theme);
      set({ theme });
    },

    toggleTheme: () => {
      const theme = get().theme === "dark" ? "light" : "dark";
      saveTheme(theme);
      applyTheme(theme);
      set({ theme });
    },

    setLanguage: (language: Language) => {
      saveLanguage(language);
      setRuntimeLanguage(language);
      applyLanguage(language);
      set({ language });
    },
    setShowDiagnostics: (open: boolean) => set({ showDiagnostics: open }),

    readDeviceErrorLog: async () => {
      if (!driver) {
        notify("error", "Bitte zuerst mit der Skitch verbinden.");
        return;
      }
      set({ busy: true });
      try {
        const raw = await driver.readErrorLog();
        set({ deviceErrorLog: bytesToHex(raw), busy: false });
        if (raw.length <= 3) {
          notify(
            "info",
            "Die Maschine liefert kein zusätzliches Fehlerprotokoll. Die Rohdaten des Status werden weiterhin angezeigt.",
          );
        } else {
          notify("success", "Geräteprotokoll gelesen. Die Rohdaten stehen in der Diagnose.");
        }
      } catch (error) {
        set({ busy: false });
        notify("error", humanizeError(error));
      }
    },

    simulateError: (code: number) => {
      if (get().mode !== "sim") return;
      const sim = driver;
      if (sim && "simulateError" in sim && typeof sim.simulateError === "function") {
        sim.simulateError(code);
        applyMachineState({
          status: MachineStatus.SewingInterruption,
          error: code,
          raw: new Uint8Array([
            0x00,
            0x01,
            MachineStatus.SewingInterruption,
            0x00,
            code,
          ]),
        });
        notify("error", tr("Test error triggered: upper thread broke."));
      }
    },
  };
});

// ---------------------------------------------------------------------------
// Derived selectors
// ---------------------------------------------------------------------------

export function currentPlacement(state: AppState) {
  if (!state.design) return null;
  return absolutePlacement(state.design, state.frame);
}

export function usePlacement() {
  const { design, frame } = useAppStore(
    useShallow((state) => ({
      design: state.design,
      frame: state.frame,
    })),
  );
  return useMemo(
    () => (design ? absolutePlacement(design, frame) : null),
    [design, frame],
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
