import { useEffect, useState } from "react";
import { useAppStore } from "../store/useAppStore";
import {
  errorHelp,
  formatErrorCode,
  statusInfo,
  type ErrorContext,
} from "../lib/machine";
import { AlertIcon, CloseIcon, RefreshIcon } from "./Icons";

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function contextLines(context: ErrorContext): string[] {
  return [
    `Zeit: ${formatTime(context.timestamp)}`,
    `Fehlercode: ${formatErrorCode(context.code)}`,
    `Status: ${statusInfo(context.status).label} (vorher: ${statusInfo(context.previousStatus).label})`,
    `Stich: ${context.stitch} / ${context.totalStitches}`,
    `Position: X ${context.positionX} · Y ${context.positionY}`,
    `Faden: ${context.threadLabel ?? "–"}${context.threadColor ? ` (${context.threadColor})` : ""}`,
    `Modell: ${context.model ?? "–"} · Firmware ${context.firmware ?? "–"} · Serie ${context.serial ?? "–"}`,
    `Rohdaten MACHINE_STATE: ${context.rawState ?? "–"}`,
  ];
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
  const help = latest ? errorHelp(latest.code) : null;

  const buildReport = (): string => {
    const lines = [
      "Skitcho Fehlerdiagnose",
      "=====================",
      `Modus: ${mode === "sim" ? "Simulation" : "Bluetooth"}`,
      `Maschine: ${machineInfo?.modelNumber ?? "–"} · Firmware ${machineInfo?.softwareVersion ?? "–"} · Serie ${machineInfo?.serialNumber ?? "–"}`,
      `Letzter MACHINE_STATE: ${machineStateRaw ?? "–"}`,
      "",
      "Hinweis: Die PP1 überträgt im Statusprotokoll nur einen Fehlercode, keinen Freitext und keine Sensorursache.",
      "",
    ];
    if (latest) {
      const currentHelp = errorHelp(latest.code);
      lines.push(
        "Aktueller Fehler",
        "----------------",
        `${formatErrorCode(latest.code)} · ${currentHelp?.category ?? "Unbekannt"} · ${currentHelp?.title ?? "Maschinenfehler"}`,
        ...contextLines(latest),
        ...(currentHelp?.causes?.length
          ? ["", "Mögliche Ursachen:", ...currentHelp.causes.map((cause) => `- ${cause}`)]
          : []),
        "",
      );
    } else {
      lines.push("Kein Fehler im aktuellen Sitzungsverlauf.", "");
    }
    if (errorHistory.length > 1) {
      lines.push("Fehlerverlauf", "-------------");
      for (const entry of errorHistory) {
        lines.push(
          `${formatTime(entry.timestamp)} · ${formatErrorCode(entry.code)} · ${statusInfo(entry.status).label} · Stich ${entry.stitch} · ${entry.threadLabel ?? "–"} · Roh ${entry.rawState ?? "–"}`,
        );
      }
      lines.push("");
    }
    if (deviceErrorLog) {
      lines.push("Antwort auf 0x1301 (experimentell)", "-----------------------------------", deviceErrorLog, "");
    }
    return lines.join("\n");
  };

  const copyReport = async () => {
    const report = buildReport();
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      notify("success", "Diagnosebericht in die Zwischenablage kopiert.");
    } catch {
      if (fallbackCopy(report)) {
        setCopied(true);
        notify("success", "Diagnosebericht in die Zwischenablage kopiert.");
      } else {
        notify("error", "Der Diagnosebericht konnte nicht kopiert werden.");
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
            <h2 id="diag-title">Fehlerdiagnose</h2>
            <p>Kontext, Rohdaten und Verlauf</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Diagnose schließen">
            <CloseIcon size={19} />
          </button>
        </div>

        <div className="diagnostics-body">
          <div className="diagnostics-note">
            Die PP1 überträgt nur einen Fehlercode. Skitcho ergänzt den maschinennahen Kontext
            (Zeitpunkt, Stich, Faden, Position, Rohbytes), kann aber keine Sensorursache erfinden.
          </div>

          {latest && help ? (
            <section className="diag-section">
              <div className="diag-heading">
                <span className="error-category">{help.category}</span>
                <strong>{formatErrorCode(latest.code)} · {help.title}</strong>
              </div>
              <div className="context-grid">
                <div><span>Zeitpunkt</span><strong>{formatTime(latest.timestamp)}</strong></div>
                <div><span>Stich</span><strong>{latest.stitch.toLocaleString("de-DE")} / {latest.totalStitches.toLocaleString("de-DE")}</strong></div>
                <div><span>Faden</span><strong>{latest.threadLabel ?? "–"}</strong></div>
                <div><span>Position</span><strong>X {latest.positionX} · Y {latest.positionY}</strong></div>
                <div><span>Status</span><strong>{statusInfo(latest.status).label}</strong></div>
                <div><span>Vorher</span><strong>{statusInfo(latest.previousStatus).label}</strong></div>
              </div>
              {help.causes?.length ? (
                <div className="diag-causes">
                  <span>Mögliche Ursachen</span>
                  <ul>
                    {help.causes.map((cause) => <li key={cause}>{cause}</li>)}
                  </ul>
                </div>
              ) : null}
              <div className="raw-block">
                <span>Rohdaten MACHINE_STATE</span>
                <code>{latest.rawState ?? machineStateRaw ?? "–"}</code>
              </div>
            </section>
          ) : (
            <section className="diag-section">
              <strong>Kein Fehler im aktuellen Sitzungsverlauf.</strong>
              <div className="raw-block">
                <span>Letzter MACHINE_STATE</span>
                <code>{machineStateRaw ?? "–"}</code>
              </div>
            </section>
          )}

          <section className="diag-section">
            <div className="diag-heading">
              <span className="side-label">Geräteprotokoll (0x1301)</span>
              <button
                type="button"
                className="btn btn-quiet btn-small"
                onClick={() => void readDeviceErrorLog()}
                disabled={busy || connection !== "connected"}
              >
                {busy ? <span className="spinner" /> : <RefreshIcon size={14} />}
                Vom Gerät lesen
              </button>
            </div>
            <div className="raw-block">
              <span>Antwort (experimentell)</span>
              <code>{deviceErrorLog ?? "Noch nicht abgefragt – das Format ist nicht offiziell dokumentiert."}</code>
            </div>
          </section>

          {errorHistory.length > 0 ? (
            <section className="diag-section">
              <div className="diag-heading">
                <span className="side-label">Fehlerverlauf dieser Sitzung</span>
              </div>
              <ul className="error-history">
                {errorHistory.map((entry) => {
                  const entryHelp = errorHelp(entry.code);
                  return (
                    <li key={`${entry.timestamp}-${entry.code}`}>
                      <span className="history-time">{formatTime(entry.timestamp)}</span>
                      <span className="history-code">{formatErrorCode(entry.code)}</span>
                      <span className="history-copy">
                        {entryHelp?.title ?? "Maschinenfehler"}
                        <small>Stich {entry.stitch.toLocaleString("de-DE")}{entry.threadLabel ? ` · ${entry.threadLabel}` : ""}</small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>

        <div className="modal-foot">
          <span className="fineprint">Keine Daten werden über das Gerät hinaus gesendet.</span>
          <div className="diag-actions">
            <button type="button" className="btn btn-quiet" onClick={() => void copyReport()}>
              {copied ? "Kopiert" : "Bericht kopieren"}
            </button>
            <button type="button" className="btn btn-soft" onClick={() => setOpen(false)}>
              Schließen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
