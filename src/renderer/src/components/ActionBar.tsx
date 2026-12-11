import type { ReactNode } from "react";
import {
  currentStep,
  useAppStore,
} from "../store/useAppStore";
import {
  MachineStatus,
  canMaskTrace,
  canResume,
  canStart,
  canUpload,
} from "../lib/machine";
import { WORKFLOW_STEPS } from "../lib/workflow";
import {
  BluetoothIcon,
  CheckIcon,
  ChevronRightIcon,
  FileIcon,
  PauseIcon,
  PlayIcon,
  ScanIcon,
  SparkleIcon,
  UploadIcon,
} from "./Icons";
import { OpenFileButton } from "./OpenFileButton";

export function ActionBar() {
  const step = useAppStore(currentStep);
  const connection = useAppStore((state) => state.connection);
  const mode = useAppStore((state) => state.mode);
  const status = useAppStore((state) => state.status);
  const busy = useAppStore((state) => state.busy);
  const design = useAppStore((state) => state.design);
  const uploadState = useAppStore((state) => state.uploadState);
  const progress = useAppStore((state) => state.progress);
  const machineError = useAppStore((state) => state.machineError);
  const connectBle = useAppStore((state) => state.connectBle);
  const startSimulator = useAppStore((state) => state.startSimulator);
  const uploadDesign = useAppStore((state) => state.uploadDesign);
  const startMaskTrace = useAppStore((state) => state.startMaskTrace);
  const startSewing = useAppStore((state) => state.startSewing);
  const pause = useAppStore((state) => state.pause);
  const resumeSewing = useAppStore((state) => state.resumeSewing);
  const setShowHelp = useAppStore((state) => state.setShowHelp);
  const refreshMachine = useAppStore((state) => state.refreshMachine);
  const working = WORKFLOW_STEPS[Math.max(0, Math.min(7, step - 1))]!;
  const connected = connection === "connected";

  const homing = status === MachineStatus.Initial || machineError === 0x72;
  const uploaded = uploadState === "done";
  const canUploadNow = connected && design && canUpload(status) && !busy;
  const canTraceNow = connected && uploaded && canMaskTrace(status, progress.currentStitch > 0) && !busy;
  const canStartNow = connected && uploaded && canStart(status) && !busy;
  const canResumeNow =
    connected &&
    (canResume(status) || (status === MachineStatus.SewingWait && progress.currentStitch > 0)) &&
    !busy;

  let primary: ReactNode;
  let secondary: ReactNode = null;

  if (!connected) {
    primary = (
      <button
        type="button"
        className="btn btn-primary btn-action"
        onClick={() => void connectBle()}
        disabled={connection === "connecting"}
      >
        {connection === "connecting" ? <span className="spinner" /> : <BluetoothIcon size={18} />}
        {connection === "connecting" ? "Verbinde …" : "Mit Skitch verbinden"}
        {connection !== "connecting" ? <ChevronRightIcon size={16} /> : null}
      </button>
    );
    secondary = (
      <button type="button" className="btn btn-quiet" onClick={() => void startSimulator()}>
        <SparkleIcon size={17} />
        Demo-Modus
      </button>
    );
  } else if (homing) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => setShowHelp(true)}>
        Aufstellen anleiten
        <ChevronRightIcon size={16} />
      </button>
    );
  } else if (!design) {
    primary = (
      <OpenFileButton className="btn btn-primary btn-action">
        <FileIcon size={18} />
        Stickdatei öffnen
        <ChevronRightIcon size={16} />
      </OpenFileButton>
    );
    secondary = (
      <button type="button" className="btn btn-quiet" onClick={() => useAppStore.getState().loadDemoDesign()}>
        <SparkleIcon size={17} />
        Beispiel laden
      </button>
    );
  } else if (!uploaded) {
    primary = (
      <button
        type="button"
        className="btn btn-primary btn-action"
        onClick={() => void uploadDesign()}
        disabled={!canUploadNow}
      >
        {busy || uploadState === "uploading" ? <span className="spinner" /> : <UploadIcon size={18} />}
        Design übertragen
        <ChevronRightIcon size={16} />
      </button>
    );
    if (status === MachineStatus.SewingWait || status === MachineStatus.MaskTraceComplete) {
      secondary = (
        <button type="button" className="btn btn-quiet" onClick={() => void startMaskTrace()} disabled={!canTraceNow}>
          <ScanIcon size={17} />
          Rahmen prüfen
        </button>
      );
    }
  } else if (canResumeNow) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void resumeSewing()}>
        {mode === "sim" ? <PlayIcon size={17} /> : <PlayIcon size={17} />}
        Weitersticken
        <ChevronRightIcon size={16} />
      </button>
    );
  } else if (status === MachineStatus.Sewing) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void pause()}>
        <PauseIcon size={17} />
        Pausieren
      </button>
    );
  } else if (status === MachineStatus.ColorChangeWait) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => setShowHelp(true)}>
        <SpoolIconFallback />
        Fadenwechsel am Gerät
      </button>
    );
  } else if (status === MachineStatus.SewingComplete) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void startSewing()}>
        <PlayIcon size={17} />
        Erneut sticken
        <ChevronRightIcon size={16} />
      </button>
    );
    secondary = (
      <OpenFileButton className="btn btn-quiet">
        <FileIcon size={17} />
        Neues Design
      </OpenFileButton>
    );
  } else if (canStartNow && status === MachineStatus.MaskTraceComplete) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void startSewing()}>
        <PlayIcon size={17} />
        Sticken starten
        <ChevronRightIcon size={16} />
      </button>
    );
    if (canTraceNow) {
      secondary = (
        <button type="button" className="btn btn-quiet" onClick={() => void startMaskTrace()}>
          <ScanIcon size={17} />
          Rahmen erneut prüfen
        </button>
      );
    }
  } else if (canTraceNow) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void startMaskTrace()}>
        <ScanIcon size={18} />
        Rahmen prüfen
        <ChevronRightIcon size={16} />
      </button>
    );
    secondary = (
      <button type="button" className="btn btn-quiet" onClick={() => void uploadDesign()} disabled={!canUploadNow}>
        <UploadIcon size={17} />
        Design neu senden
      </button>
    );
  } else if (
    status === MachineStatus.MaskTraceLockWait ||
    status === MachineStatus.MaskTracing ||
    status === MachineStatus.SewingWait
  ) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => setShowHelp(true)}>
        {status === MachineStatus.SewingWait ? <PlayIcon size={17} /> : <ScanIcon size={18} />}
        {status === MachineStatus.MaskTraceLockWait
          ? "Am Gerät bestätigen"
          : status === MachineStatus.MaskTracing
            ? "Rahmenprüfung läuft"
            : "Am Gerät Start/Pause drücken"}
      </button>
    );
  } else {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void refreshMachine()}>
        Status aktualisieren
      </button>
    );
  }

  if (connected && design && uploaded && status !== MachineStatus.Sewing && !secondary) {
    secondary = (
      <OpenFileButton className="btn btn-quiet">
        <FileIcon size={17} />
        Andere Datei
      </OpenFileButton>
    );
  }

  return (
    <footer className="actionbar">
      <div className="action-context">
        <span className="step-badge">
          {step >= 8 ? <CheckIcon size={13} /> : step}
          <span>/ 8</span>
        </span>
        <div>
          <strong>{working.label}</strong>
          <span>{working.hint}</span>
        </div>
      </div>
      <div className="action-buttons">
        {secondary}
        {primary}
      </div>
    </footer>
  );
}

function SpoolIconFallback() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M7 4h10M7 20h10M8 4v16M16 4v16" />
      <path d="M8 8h8M8 12h8M8 16h8" opacity=".6" />
    </svg>
  );
}
