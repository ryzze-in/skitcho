import {
  currentThreadBlock,
  progressRatio,
  remainingSeconds,
  sewnDesignIndex,
  useAppStore,
} from "../store/useAppStore";
import {
  MachineStatus,
  canAdjustStitch,
  errorHelp,
  formatErrorCode,
  isBusyStatus,
  NO_ERROR,
  statusInfo,
} from "../lib/machine";
import { formatClock, formatDuration, formatMm } from "../lib/storage";
import {
  AlertIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ClockIcon,
  PauseIcon,
  SpoolIcon,
  StitchIcon,
  TargetIcon,
} from "./Icons";

function blockCounts(blocks: Array<{ runs: Array<{ points: unknown[] }> }>) {
  let total = 0;
  return blocks.map((block, index) => {
    const count = block.runs.reduce((sum, run) => sum + run.points.length, 0);
    const start = total;
    total += count;
    return { index, count, start, end: total };
  });
}

export function Monitor() {
  const connection = useAppStore((state) => state.connection);
  const mode = useAppStore((state) => state.mode);
  const status = useAppStore((state) => state.status);
  const machineError = useAppStore((state) => state.machineError);
  const patternInfo = useAppStore((state) => state.patternInfo);
  const progress = useAppStore((state) => state.progress);
  const design = useAppStore((state) => state.design);
  const machineInfo = useAppStore((state) => state.machineInfo);
  const uploadState = useAppStore((state) => state.uploadState);
  const foreignPattern = useAppStore((state) => state.foreignPattern);
  const connectionError = useAppStore((state) => state.connectionError);
  const ratio = useAppStore(progressRatio);
  const sewn = useAppStore(sewnDesignIndex);
  const currentThread = useAppStore(currentThreadBlock);
  const remaining = useAppStore(remainingSeconds);
  const clearError = useAppStore((state) => state.clearError);
  const adjustStitch = useAppStore((state) => state.adjustStitch);
  const simulateError = useAppStore((state) => state.simulateError);
  const moveColorBlock = useAppStore((state) => state.moveColorBlock);
  const busy = useAppStore((state) => state.busy);
  const errorContext = useAppStore((state) => state.errorContext);
  const setShowDiagnostics = useAppStore((state) => state.setShowDiagnostics);
  const info = statusInfo(status);
  const error = errorHelp(machineError);
  const connected = connection === "connected";
  const contextHint = (() => {
    if (!errorContext) return null;
    if (errorContext.previousStatus === MachineStatus.ColorChangeWait) {
      return "Der Fehler trat direkt beim Fadenwechsel auf. Prüfe den neu eingefädelten Faden und die Nadel.";
    }
    if (
      (errorContext.code === 0x60 || errorContext.code === 0x62) &&
      errorContext.stitch < 50
    ) {
      return "Der Fehler trat kurz nach dem Start auf. Häufig liegt der Faden nicht unter dem Nähfuß oder das Fadenende ist zu kurz.";
    }
    if (errorContext.code === 0x61 && errorContext.stitch > 500) {
      return "Nach vielen Stichen ist bei einem Unterfadenfehler oft die Spule leer oder verheddert.";
    }
    if (errorContext.code === 0x01) {
      return "Bei einem Sicherheitsfehler prüfe zuerst, ob der Rahmen anstößt oder sich Faden um die Nadel gewickelt hat.";
    }
    return null;
  })();

  const total = patternInfo.totalStitches || design?.stitchCount || 0;
  const speed =
    progress.currentTime > 0
      ? Math.round((progress.currentStitch / progress.currentTime) * 60)
      : patternInfo.speed || (status === MachineStatus.Sewing ? 0 : 0);
  const eta =
    remaining !== null && remaining > 0 && connected && status === MachineStatus.Sewing
      ? formatClock(new Date(Date.now() + remaining * 1000))
      : null;

  const ranges = design ? blockCounts(design.blocks) : [];
  const colorLocked =
    uploadState === "uploading" ||
    isBusyStatus(status) ||
    status === MachineStatus.MaskTraceLockWait ||
    status === MachineStatus.MaskTracing ||
    (progress.currentStitch > 0 && status !== MachineStatus.SewingComplete);
  const activeBlock = design
    ? Math.min(currentThread, design.blocks.length - 1)
    : 0;
  const isThreadActive =
    connected &&
    (status === MachineStatus.Sewing ||
      status === MachineStatus.Pause ||
      status === MachineStatus.ColorChangeWait ||
      status === MachineStatus.SewingInterruption ||
      status === MachineStatus.Stop ||
      status === MachineStatus.SewingWait);

  return (
    <aside className="monitor">
      <section className="monitor-card status-card">
        <div className="card-head">
          <span className="side-label">Live-Status</span>
          <span className={`live-pill ${connected ? "on" : "off"}`}>
            <span className="status-dot" />
            {mode === "sim" ? "DEMO" : connected ? "VERBUNDEN" : "OFFLINE"}
          </span>
        </div>
        <div className="status-main">
          <div className={`status-orb tone-${info.tone} ${status === MachineStatus.Sewing ? "is-spinning" : ""}`}>
            {status === MachineStatus.Sewing ? (
              <StitchIcon size={24} />
            ) : status === MachineStatus.Pause ? (
              <PauseIcon size={22} />
            ) : status === MachineStatus.SewingComplete ? (
              <CheckIcon size={24} />
            ) : (
              <TargetIcon size={23} />
            )}
          </div>
          <div>
            <h2>{connected ? info.label : "Nicht verbunden"}</h2>
            <p>{connected ? info.hint : "Verbinde die Skitch, um Status, Stiche und Restzeit live zu sehen."}</p>
          </div>
        </div>
        {connected && design && !foreignPattern ? (
          <div className="current-thread-strip">
            <span className="thread-swatch" style={{ background: design.blocks[activeBlock]?.color }} />
            <span>
              Aktueller Faden: <strong>{design.blocks[activeBlock]?.label || `Faden ${activeBlock + 1}`}</strong>
            </span>
          </div>
        ) : null}
        {connectionError ? <div className="inline-error">{connectionError}</div> : null}
      </section>

      {canAdjustStitch(status, progress.currentStitch) ? (
        <section className="monitor-card nudge-card">
          <div className="card-head">
            <span className="side-label">Stichposition korrigieren</span>
            <span className="muted-small">
              {progress.currentStitch.toLocaleString("de-DE")} / {total.toLocaleString("de-DE")}
            </span>
          </div>
          <p className="nudge-copy">
            Nach einem Fadenfehler oder einer Pause kannst du die Nadel vor oder zurück
            setzen. Danach normal weitersticken.
          </p>
          <div className="nudge-grid">
            {([-100, -10, -5, 5, 10, 100] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={`nudge-btn ${value < 0 ? "minus" : "plus"}`}
                disabled={
                  busy ||
                  (value < 0 && progress.currentStitch <= 0) ||
                  (value > 0 && progress.currentStitch >= total)
                }
                onClick={() => void adjustStitch(value)}
                title={`${Math.abs(value)} Stiche ${value < 0 ? "zurück" : "vor"}`}
              >
                {value < 0 ? "−" : "+"}
                {Math.abs(value)}
              </button>
            ))}
          </div>
          <p className="nudge-note">
            {status === MachineStatus.Stop
              ? "Bei einem gestoppten Auftrag zuerst den Fehler an der Maschine beheben."
              : "Die Maschine muss pausiert bzw. unterbrochen sein. Der Sprung wird direkt an die Nadelposition übernommen."}
          </p>
        </section>
      ) : null}

      <section className="monitor-card progress-card">
        <div className="card-head">
          <span className="side-label">Fortschritt</span>
          {eta ? <span className="eta">fertig ca. {eta}</span> : null}
        </div>
        <div className="progress-headline">
          <strong>{Math.round(ratio * 100)}<span>%</span></strong>
          <div className="progress-caption">
            <span>{progress.currentStitch.toLocaleString("de-DE")} von {total.toLocaleString("de-DE")} Stichen</span>
            <span className={`upload-state ${uploadState}`}>
              {uploadState === "done" ? "Übertragen" : uploadState === "uploading" ? "Wird gesendet …" : "Noch nicht gesendet"}
            </span>
          </div>
        </div>
        <div className="progress-track large">
          <span className={status === MachineStatus.Sewing ? "is-live" : ""} style={{ width: `${Math.max(0, Math.min(100, ratio * 100))}%` }} />
        </div>
        <div className="stat-grid">
          <div className="stat">
            <span className="stat-icon"><StitchIcon size={16} /></span>
            <span className="stat-label">Stiche</span>
            <strong>{progress.currentStitch.toLocaleString("de-DE")}</strong>
          </div>
          <div className="stat">
            <span className="stat-icon"><ClockIcon size={16} /></span>
            <span className="stat-label">Restzeit</span>
            <strong>{remaining !== null ? formatDuration(remaining) : "–"}</strong>
          </div>
          <div className="stat">
            <span className="stat-icon"><TargetIcon size={16} /></span>
            <span className="stat-label">Verstrichen</span>
            <strong>{progress.currentTime > 0 ? formatDuration(progress.currentTime) : "–"}</strong>
          </div>
          <div className="stat">
            <span className="stat-icon"><SpoolIcon size={16} /></span>
            <span className="stat-label">Tempo</span>
            <strong>{speed > 0 ? `${speed.toLocaleString("de-DE")}` : "–"} <small>Sti/min</small></strong>
          </div>
        </div>
      </section>

      {design ? (
        <section className="monitor-card threads-card">
          <div className="card-head">
            <span className="side-label">Fäden</span>
            <span className="muted-small">{design.blocks.length} Farben</span>
          </div>
          <ul className="thread-list">
            {design.blocks.map((block, index) => {
              const range = ranges[index]!;
              const isActive = isThreadActive && index === activeBlock && !foreignPattern;
              const isDone = !foreignPattern && (sewn >= range.end || status === MachineStatus.SewingComplete);
              return (
                <li key={`${block.color}-${index}`} className={`thread-row ${isActive ? "active" : ""} ${isDone ? "done" : ""}`}>
                  <span className="thread-swatch large" style={{ background: block.color }} />
                  <span className="thread-copy">
                    <strong>{block.label || `Faden ${index + 1}`}</strong>
                    <span>
                      {block.itemName ? `${block.itemName} · ` : ""}
                      {range.count.toLocaleString("de-DE")} Stiche
                    </span>
                  </span>
                  {isActive ? <span className="thread-tag">AKTUELL</span> : isDone ? <CheckIcon size={15} /> : null}
                  <span className="thread-order">
                    <button
                      type="button"
                      className="thread-order-btn"
                      title="Farbe früher sticken"
                      onClick={() => moveColorBlock(index, -1)}
                      disabled={colorLocked || index === 0}
                    >
                      <ChevronUpIcon size={13} />
                    </button>
                    <button
                      type="button"
                      className="thread-order-btn"
                      title="Farbe später sticken"
                      onClick={() => moveColorBlock(index, 1)}
                      disabled={colorLocked || index === design.blocks.length - 1}
                    >
                      <ChevronDownIcon size={13} />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
          {foreignPattern ? (
            <p className="card-note">Die Maschine stickt momentan ein anderes Design. Fadeninformationen beziehen sich auf deine geöffnete Datei.</p>
          ) : null}
        </section>
      ) : null}

      {error && machineError !== NO_ERROR ? (
        <section className={`monitor-card error-card ${error.informational ? "info" : ""}`}>
          <div className="error-head">
            <span className="error-icon"><AlertIcon size={19} /></span>
            <div>
              <span className="side-label">Fehlermeldung {formatErrorCode(machineError)}</span>
              <h3>{error.title}</h3>
            </div>
          </div>
          <p>{error.description}</p>
          {error.causes && error.causes.length > 0 ? (
            <div className="error-causes">
              <span>Mögliche Ursachen</span>
              <ul>
                {error.causes.map((cause) => (
                  <li key={cause}>{cause}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {errorContext ? (
            <div className="error-context-line">
              {error.category ? <span className="error-category">{error.category}</span> : null}
              <span>
                Stich {errorContext.stitch.toLocaleString("de-DE")}
                {errorContext.threadLabel ? ` · ${errorContext.threadLabel}` : ""}
                {" · "}
                {new Date(errorContext.timestamp).toLocaleTimeString("de-DE", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          ) : null}
          {contextHint ? <div className="error-hint">{contextHint}</div> : null}
          <ol className="error-steps">
            {error.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <div className="error-actions">
            <button
              type="button"
              className="btn btn-soft btn-small"
              onClick={() => setShowDiagnostics(true)}
            >
              Details &amp; Diagnose
            </button>
            {!error.informational ? (
              <button type="button" className="btn btn-soft btn-small" onClick={() => void clearError()}>
                Fehler quittieren
              </button>
            ) : null}
            {error.rollback && canAdjustStitch(status, progress.currentStitch) ? (
              <button
                type="button"
                className="btn btn-quiet btn-small"
                onClick={() => void adjustStitch(-error.rollback!)}
              >
                −{error.rollback} Stiche zurücksetzen
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {connected && status === MachineStatus.ColorChangeWait ? (
        <section className="monitor-card color-card">
          <div className="card-head">
            <span className="side-label">Fadenwechsel</span>
            <span className="thread-swatch" style={{ background: design?.blocks[activeBlock]?.color }} />
          </div>
          <h3>{design?.blocks[activeBlock]?.label || `Faden ${activeBlock + 1}`}</h3>
          <p>Neuen Faden einfädeln und am Gerät die Accept-Taste drücken. Danach läuft es automatisch weiter.</p>
        </section>
      ) : null}

      {connected && machineInfo ? (
        <details className="monitor-card machine-details">
          <summary>
            <span className="side-label">Maschinen-Info</span>
            <span className="summary-model">{machineInfo.modelNumber}</span>
          </summary>
          <dl className="detail-grid">
            <div><dt>Serie</dt><dd>{machineInfo.serialNumber || "–"}</dd></div>
            <div><dt>Firmware</dt><dd>{machineInfo.softwareVersion}</dd></div>
            <div><dt>Bluetooth</dt><dd>{machineInfo.bluetoothVersion}</dd></div>
            <div><dt>MAC</dt><dd>{machineInfo.macAddress || "–"}</dd></div>
            <div><dt>Fläche</dt><dd>{formatMm(machineInfo.maxWidth)} × {formatMm(machineInfo.maxHeight)}</dd></div>
            <div><dt>Service</dt><dd>{machineInfo.serviceCount?.toLocaleString("de-DE") ?? "–"}</dd></div>
            <div><dt>Stiche gesamt</dt><dd>{machineInfo.totalCount?.toLocaleString("de-DE") ?? "–"}</dd></div>
            <div><dt>Auftrag</dt><dd>{design?.format || "–"}</dd></div>
          </dl>
          {mode === "sim" ? (
            <div className="dev-row">
              <button type="button" className="btn btn-quiet btn-small" onClick={() => simulateError(0x60)}>
                Testfehler auslösen
              </button>
            </div>
          ) : null}
        </details>
      ) : null}
    </aside>
  );
}
