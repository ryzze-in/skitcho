import type { ReactNode } from "react";
import { currentStep, useAppStore } from "../store/useAppStore";
import {
  MachineStatus,
  canMaskTrace,
  canResume,
  canStart,
  canUpload,
} from "../lib/machine";
import { WORKFLOW_STEPS } from "../lib/workflow";
import { useI18n } from "../i18n/useI18n";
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
  const loadDemoDesign = useAppStore((state) => state.loadDemoDesign);
  const { t } = useI18n();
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
        {connection === "connecting" ? t("Connecting …") : t("Connect to Skitch")}
        {connection !== "connecting" ? <ChevronRightIcon size={16} /> : null}
      </button>
    );
    secondary = (
      <button type="button" className="btn btn-quiet" onClick={() => void startSimulator()}>
        <SparkleIcon size={17} />
        {t("Demo mode")}
      </button>
    );
  } else if (homing) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => setShowHelp(true)}>
        {t("Set-up guidance")}
        <ChevronRightIcon size={16} />
      </button>
    );
  } else if (!design) {
    primary = (
      <OpenFileButton className="btn btn-primary btn-action">
        <FileIcon size={18} />
        {t("Open stitch file")}
        <ChevronRightIcon size={16} />
      </OpenFileButton>
    );
    secondary = (
      <button type="button" className="btn btn-quiet" onClick={loadDemoDesign}>
        <SparkleIcon size={17} />
        {t("Load example")}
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
        {t("Transfer design")}
        <ChevronRightIcon size={16} />
      </button>
    );
    if (status === MachineStatus.SewingWait || status === MachineStatus.MaskTraceComplete) {
      secondary = (
        <button type="button" className="btn btn-quiet" onClick={() => void startMaskTrace()} disabled={!canTraceNow}>
          <ScanIcon size={17} />
          {t("Check hoop")}
        </button>
      );
    }
  } else if (canResumeNow) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void resumeSewing()}>
        <PlayIcon size={17} />
        {t("Resume sewing")}
        <ChevronRightIcon size={16} />
      </button>
    );
  } else if (status === MachineStatus.Sewing) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void pause()}>
        <PauseIcon size={17} />
        {t("Pause")}
      </button>
    );
  } else if (status === MachineStatus.ColorChangeWait) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => setShowHelp(true)}>
        <PlayIcon size={17} />
        {t("Thread change on machine")}
      </button>
    );
  } else if (status === MachineStatus.SewingComplete) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void startSewing()}>
        <PlayIcon size={17} />
        {t("Sew again")}
        <ChevronRightIcon size={16} />
      </button>
    );
    secondary = (
      <OpenFileButton className="btn btn-quiet">
        <FileIcon size={17} />
        {t("New design")}
      </OpenFileButton>
    );
  } else if (canTraceNow && status !== MachineStatus.MaskTraceComplete) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void startMaskTrace()}>
        <ScanIcon size={18} />
        {t("Check hoop")}
        <ChevronRightIcon size={16} />
      </button>
    );
    secondary = (
      <button type="button" className="btn btn-quiet" onClick={() => void uploadDesign()} disabled={!canUploadNow}>
        <UploadIcon size={17} />
        {t("Send design again")}
      </button>
    );
  } else if (canStartNow && status === MachineStatus.MaskTraceComplete) {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void startSewing()}>
        <PlayIcon size={17} />
        {t("Start sewing")}
        <ChevronRightIcon size={16} />
      </button>
    );
    secondary = (
      <OpenFileButton className="btn btn-quiet">
        <FileIcon size={17} />
        {t("Another file")}
      </OpenFileButton>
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
          ? t("Confirm on machine")
          : status === MachineStatus.MaskTracing
            ? t("Hoop check running")
            : t("Press Start/Pause on the machine")}
      </button>
    );
  } else {
    primary = (
      <button type="button" className="btn btn-primary btn-action" onClick={() => void refreshMachine()}>
        {t("Refresh status")}
      </button>
    );
  }

  if (connected && design && uploaded && status !== MachineStatus.Sewing && !secondary) {
    secondary = (
      <OpenFileButton className="btn btn-quiet">
        <FileIcon size={17} />
        {t("Another file")}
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
          <strong>{t(working.label)}</strong>
          <span>{t(working.hint)}</span>
        </div>
      </div>
      <div className="action-buttons">
        {secondary}
        {primary}
      </div>
    </footer>
  );
}
