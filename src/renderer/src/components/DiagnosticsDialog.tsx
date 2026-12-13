import { useEffect, useState } from "react";
import { useAppStore } from "../store/useAppStore";
import {
  errorHelp,
  formatErrorCode,
  statusInfo,
  type ErrorContext,
} from "../lib/machine";
import { useI18n } from "../i18n/useI18n";
import { AlertIcon, CloseIcon, RefreshIcon } from "./Icons";

function formatTime(timestamp: number, locale: string): string {
  return new Date(timestamp).toLocaleString(locale, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function fallbackCopy(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function DiagnosticsDialog() {
  const open = useAppStore((state) => state.showDiagnostics);
  const setOpen = useAppStore((state) => state.setShowDiagnostics);
  const errorContext = useAppStore((state) => state.errorContext);
  const errorHistory = useAppStore((state) => state.errorHistory);
  const machineStateRaw = useAppStore((state) => state.machineStateRaw);
  const deviceErrorLog = useAppStore((state) => state.deviceErrorLog);
  const machineInfo = useAppStore((state) => state.machineInfo);
  const mode = useAppStore((state) => state.mode);
  const connection = useAppStore((state) => state.connection);
  const readDeviceErrorLog = useAppStore((state) => state.readDeviceErrorLog);
  const busy = useAppStore((state) => state.busy);
  const notify = useAppStore((state) => state.notify);
  const { t, language, locale } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open) return null;

  const latest = errorContext ?? errorHistory[0] ?? null;
  const help = latest ? errorHelp(latest.code, language) : null;

  const contextLines = (context: ErrorContext): string[] => [
    `${t("Timestamp")}: ${formatTime(context.timestamp, locale)}`,
    `${t("Error code")}: ${formatErrorCode(context.code)}`,
    `${t("Status")}: ${statusInfo(context.status, language).label} (${t("Before")}: ${statusInfo(context.previousStatus, language).label})`,
    `${t("Stitch")}: ${context.stitch} / ${context.totalStitches}`,
    `${t("Position")}: X ${context.positionX} · Y ${context.positionY}`,
    `${t("Thread")}: ${context.threadLabel ?? "–"}${context.threadColor ? ` (${context.threadColor})` : ""}`,
    `${t("Firmware")}: ${context.firmware ?? "–"} · ${t("Serial")}: ${context.serial ?? "–"}`,
    `${t("MACHINE_STATE raw data")}: ${context.rawState ?? "–"}`,
  ];

  const buildReport = (): string => {
    const lines = [
      "Skitcho",
      t("Error diagnostics"),
      "=====================",
      `${t("Firmware")}: ${machineInfo?.softwareVersion ?? "–"} · ${t("Serial")}: ${machineInfo?.serialNumber ?? "–"}`,
      `${t("Last MACHINE_STATE")}: ${machineStateRaw ?? "–"}`,
      "",
      t("The PP1 only transmits one error code. Skitcho adds machine-near context (time, stitch, thread, position, raw bytes), but cannot invent a sensor cause."),
      "",
    ];
    if (latest) {
      const currentHelp = errorHelp(latest.code, language);
      lines.push(
        t("Error"),
        "----------------",
        `${formatErrorCode(latest.code)} · ${currentHelp?.category ?? t("Unknown")} · ${currentHelp?.title ?? t("Machine error")}`,
        ...contextLines(latest),
        ...(currentHelp?.causes?.length
          ? ["", `${t("Possible causes")}:`, ...currentHelp.causes.map((cause) => `- ${cause}`)]
          : []),
        "",
      );
    } else {
      lines.push(t("No error in this session."), "");
    }
    if (errorHistory.length > 1) {
      lines.push(t("Error history this session"), "-------------");
      for (const entry of errorHistory) {
        lines.push(
          `${formatTime(entry.timestamp, locale)} · ${formatErrorCode(entry.code)} · ${statusInfo(entry.status, language).label} · ${t("Stitch")} ${entry.stitch} · ${entry.threadLabel ?? "–"} · ${t("MACHINE_STATE raw data")} ${entry.rawState ?? "–"}`,
        );
      }
      lines.push("");
    }
    if (deviceErrorLog) {
      lines.push(t("Device log (0x1301)"), "-----------------------------------", deviceErrorLog, "");
    }
    return lines.join("\n");
  };

  const copyReport = async () => {
    const report = buildReport();
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      notify("success", t("Diagnostics report copied to the clipboard."));
    } catch {
      if (fallbackCopy(report)) {
        setCopied(true);
        notify("success", t("Diagnostics report copied to the clipboard."));
      } else {
        notify("error", t("The diagnostics report could not be copied."));
      }
    }
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal diagnostics-modal" role="dialog" aria-modal="true" aria-labelledby="diag-title">
        <div className="modal-head">
          <div className="modal-icon amber">
            <AlertIcon size={21} />
          </div>
          <div>
            <h2 id="diag-title">{t("Error diagnostics")}</h2>
            <p>{t("Context, raw data and history")}</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label={t("Close")}>
            <CloseIcon size={19} />
          </button>
        </div>

        <div className="diagnostics-body">
          <div className="diagnostics-note">
            {t("The PP1 only transmits one error code. Skitcho adds machine-near context (time, stitch, thread, position, raw bytes), but cannot invent a sensor cause.")}
          </div>

          {latest && help ? (
            <section className="diag-section">
              <div className="diag-heading">
                <span className="error-category">{help.category}</span>
                <strong>{formatErrorCode(latest.code)} · {help.title}</strong>
              </div>
              <div className="context-grid">
                <div><span>{t("Timestamp")}</span><strong>{formatTime(latest.timestamp, locale)}</strong></div>
                <div><span>{t("Stitch")}</span><strong>{latest.stitch.toLocaleString(locale)} / {latest.totalStitches.toLocaleString(locale)}</strong></div>
                <div><span>{t("Thread")}</span><strong>{latest.threadLabel ?? "–"}</strong></div>
                <div><span>{t("Position")}</span><strong>X {latest.positionX} · Y {latest.positionY}</strong></div>
                <div><span>{t("Status")}</span><strong>{statusInfo(latest.status, language).label}</strong></div>
                <div><span>{t("Before")}</span><strong>{statusInfo(latest.previousStatus, language).label}</strong></div>
              </div>
              {help.causes?.length ? (
                <div className="diag-causes">
                  <span>{t("Possible causes")}</span>
                  <ul>
                    {help.causes.map((cause) => <li key={cause}>{cause}</li>)}
                  </ul>
                </div>
              ) : null}
              <div className="raw-block">
                <span>{t("MACHINE_STATE raw data")}</span>
                <code>{latest.rawState ?? machineStateRaw ?? "–"}</code>
              </div>
            </section>
          ) : (
            <section className="diag-section">
              <strong>{t("No error in this session.")}</strong>
              <div className="raw-block">
                <span>{t("Last MACHINE_STATE")}</span>
                <code>{machineStateRaw ?? "–"}</code>
              </div>
            </section>
          )}

          <section className="diag-section">
            <div className="diag-heading">
              <span className="side-label">{t("Device log (0x1301)")}</span>
              <button
                type="button"
                className="btn btn-quiet btn-small"
                onClick={() => void readDeviceErrorLog()}
                disabled={busy || connection !== "connected"}
              >
                {busy ? <span className="spinner" /> : <RefreshIcon size={14} />}
                {t("Read from device")}
              </button>
            </div>
            <div className="raw-block">
              <span>{t("Response (experimental)")}</span>
              <code>{deviceErrorLog ?? t("Not queried yet – the format is not officially documented.")}</code>
            </div>
          </section>

          {errorHistory.length > 0 ? (
            <section className="diag-section">
              <div className="diag-heading">
                <span className="side-label">{t("Error history this session")}</span>
              </div>
              <ul className="error-history">
                {errorHistory.map((entry) => {
                  const entryHelp = errorHelp(entry.code, language);
                  return (
                    <li key={`${entry.timestamp}-${entry.code}`}>
                      <span className="history-time">{formatTime(entry.timestamp, locale)}</span>
                      <span className="history-code">{formatErrorCode(entry.code)}</span>
                      <span className="history-copy">
                        {entryHelp?.title ?? t("Machine error")}
                        <small>
                          {t("Stitch")} {entry.stitch.toLocaleString(locale)}
                          {entry.threadLabel ? ` · ${entry.threadLabel}` : ""}
                        </small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="modal-foot">
          <span className="fineprint">{t("No data is sent beyond the device.")}</span>
          <div className="diag-actions">
            <button type="button" className="btn btn-quiet" onClick={() => void copyReport()}>
              {copied ? t("Copied") : t("Copy report")}
            </button>
            <button type="button" className="btn btn-soft" onClick={() => setOpen(false)}>
              {t("Close")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
