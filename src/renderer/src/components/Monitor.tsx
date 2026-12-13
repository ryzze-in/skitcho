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
import { useI18n } from "../i18n/useI18n";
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
  const { t, language, locale, localizeName } = useI18n();

  const info = statusInfo(status, language);
  const error = errorHelp(machineError, language);
  const connected = connection === "connected";
  const contextHint = (() => {
    if (!errorContext) return null;
    if (errorContext.previousStatus === MachineStatus.ColorChangeWait) {
      return t("The error occurred during a thread change. Check the newly threaded colour and the needle.");
    }
    if (
      (errorContext.code === 0x60 || errorContext.code === 0x62) &&
      errorContext.stitch < 50
    ) {
      return t("The error occurred shortly after the start. Often the thread is not under the presser foot or the thread tail is too short.");
    }
    if (errorContext.code === 0x61 && errorContext.stitch > 500) {
      return t("After many stitches, a lower-thread error often means the bobbin is empty or tangled.");
    }
    if (errorContext.code === 0x01) {
      return t("For a safety error, first check whether the hoop is hitting something or thread has wrapped around the needle.");
    }
    return null;
  })();

  const total = patternInfo.totalStitches || design?.stitchCount || 0;
  const speed =
    progress.currentTime > 0
      ? Math.round((progress.currentStitch / progress.currentTime) * 60)
      : patternInfo.speed || 0;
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
  const activeBlock = design ? Math.min(currentThread, design.blocks.length - 1) : 0;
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
          <span className="side-label">{t("Live status")}</span>
          <span className={`live-pill ${connected ? "on" : "off"}`}>
            <span className="status-dot" />
            {mode === "sim" ? t("DEMO") : connected ? t("Connected") : t("Offline")}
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
            <h2>{connected ? info.label : t("Not connected")}</h2>
            <p>{connected ? info.hint : t("Connect the Skitch to see status, stitches and remaining time live.")}</p>
          </div>
        </div>
        {connected && design && !foreignPattern ? (
          <div className="current-thread-strip">
            <span className="thread-swatch" style={{ background: design.blocks[activeBlock]?.color }} />
            <span>
              {t("Current thread:")}{" "}
              <strong>{localizeName(design.blocks[activeBlock]?.label) || t("Thread {number}", { number: activeBlock + 1 })}</strong>
            </span>
          </div>
        ) : null}
        {connectionError ? <div className="inline-error">{connectionError}</div> : null}
      </section>

      {canAdjustStitch(status, progress.currentStitch) ? (
        <section className="monitor-card nudge-card">
          <div className="card-head">
            <span className="side-label">{t("Correct stitch position")}</span>
            <span className="muted-small">
              {progress.currentStitch.toLocaleString(locale)} / {total.toLocaleString(locale)}
            </span>
          </div>
          <p className="nudge-copy">
            {t("After a thread problem or a pause you can move the needle forward or backward. Continue normally afterwards.")}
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
                title={t(value < 0 ? "{count} stitches back" : "{count} stitches forward", {
                  count: Math.abs(value),
                })}
              >
                {value < 0 ? "−" : "+"}
                {Math.abs(value)}
              </button>
            ))}
          </div>
          <p className="nudge-note">
            {status === MachineStatus.Stop
              ? t("For a stopped job, fix the error on the machine first.")
              : t("The machine must be paused or interrupted. The jump is applied directly to the needle position.")}
          </p>
        </section>
      ) : null}

      <section className="monitor-card progress-card">
        <div className="card-head">
          <span className="side-label">{t("Progress")}</span>
          {eta ? <span className="eta">{t("Done around {time}", { time: eta })}</span> : null}
        </div>
        <div className="progress-headline">
          <strong>
            {Math.round(ratio * 100)}
            <span>%</span>
          </strong>
          <div className="progress-caption">
            <span>
              {t("{current} of {total} stitches", {
                current: progress.currentStitch.toLocaleString(locale),
                total: total.toLocaleString(locale),
              })}
            </span>
            <span className={`upload-state ${uploadState}`}>
              {uploadState === "done"
                ? t("Transferred")
                : uploadState === "uploading"
                  ? t("Sending …")
                  : t("Not sent yet")}
            </span>
          </div>
        </div>
        <div className="progress-track large">
          <span
            className={status === MachineStatus.Sewing ? "is-live" : ""}
            style={{ width: `${Math.max(0, Math.min(100, ratio * 100))}%` }}
          />
        </div>
        <div className="stat-grid">
          <div className="stat">
            <span className="stat-icon"><StitchIcon size={16} /></span>
            <span className="stat-label">{t("Stitches")}</span>
            <strong>{progress.currentStitch.toLocaleString(locale)}</strong>
          </div>
          <div className="stat">
            <span className="stat-icon"><ClockIcon size={16} /></span>
            <span className="stat-label">{t("Remaining")}</span>
            <strong>{remaining !== null ? formatDuration(remaining) : "–"}</strong>
          </div>
          <div className="stat">
            <span className="stat-icon"><TargetIcon size={16} /></span>
            <span className="stat-label">{t("Elapsed")}</span>
            <strong>{progress.currentTime > 0 ? formatDuration(progress.currentTime) : "–"}</strong>
          </div>
          <div className="stat">
            <span className="stat-icon"><SpoolIcon size={16} /></span>
            <span className="stat-label">{t("Speed")}</span>
            <strong>{speed > 0 ? speed.toLocaleString(locale) : "–"} <small>{t("spm")}</small></strong>
          </div>
        </div>
      </section>

      {design ? (
        <section className="monitor-card threads-card">
          <div className="card-head">
            <span className="side-label">{t("Threads")}</span>
            <span className="muted-small">{t(design.blocks.length === 1 ? "{count} colour" : "{count} colours", { count: design.blocks.length })}</span>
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
                    <strong>{localizeName(block.label) || t("Thread {number}", { number: index + 1 })}</strong>
                    <span>
                      {block.itemName ? `${block.itemName} · ` : ""}
                      {t("{count} stitches", { count: range.count.toLocaleString(locale) })}
                    </span>
                  </span>
                  {isActive ? <span className="thread-tag">{t("CURRENT")}</span> : isDone ? <CheckIcon size={15} /> : null}
                  <span className="thread-order">
                    <button
                      type="button"
                      className="thread-order-btn"
                      title={t("Sew this colour earlier")}
                      onClick={() => moveColorBlock(index, -1)}
                      disabled={colorLocked || index === 0}
                    >
                      <ChevronUpIcon size={13} />
                    </button>
                    <button
                      type="button"
                      className="thread-order-btn"
                      title={t("Sew this colour later")}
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
            <p className="card-note">{t("A different design is being embroidered right now. Thread info refers to the file you opened.")}</p>
          ) : null}
        </section>
      ) : null}

      {error && machineError !== NO_ERROR ? (
        <section className={`monitor-card error-card ${error.informational ? "info" : ""}`}>
          <div className="error-head">
            <span className="error-icon"><AlertIcon size={19} /></span>
            <div>
              <span className="side-label">{t("Error")} {formatErrorCode(machineError)}</span>
              <h3>{error.title}</h3>
            </div>
          </div>
          <p>{error.description}</p>
          {error.causes && error.causes.length > 0 ? (
            <div className="error-causes">
              <span>{t("Possible causes")}</span>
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
                {t("Stitch {stitch}", { stitch: errorContext.stitch.toLocaleString(locale) })}
                {errorContext.threadLabel ? ` · ${errorContext.threadLabel}` : ""}
                {" · "}
                {new Date(errorContext.timestamp).toLocaleTimeString(locale, {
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
              {t("Details & diagnostics")}
            </button>
            {!error.informational ? (
              <button type="button" className="btn btn-soft btn-small" onClick={() => void clearError()}>
                {t("Clear error")}
              </button>
            ) : null}
            {error.rollback && canAdjustStitch(status, progress.currentStitch) ? (
              <button
                type="button"
                className="btn btn-quiet btn-small"
                onClick={() => void adjustStitch(-error.rollback!)}
              >
                {t("Reset {count} stitches", { count: error.rollback })}
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {connected && status === MachineStatus.ColorChangeWait ? (
        <section className="monitor-card color-card">
          <div className="card-head">
            <span className="side-label">{t("Thread change")}</span>
            <span className="thread-swatch" style={{ background: design?.blocks[activeBlock]?.color }} />
          </div>
          <h3>{localizeName(design?.blocks[activeBlock]?.label) || t("Thread {number}", { number: activeBlock + 1 })}</h3>
          <p>{t("Thread a new colour and press Accept on the machine. It continues automatically.")}</p>
        </section>
      ) : null}

      {connected && machineInfo ? (
        <details className="monitor-card machine-details">
          <summary>
            <span className="side-label">{t("Machine info")}</span>
            <span className="summary-model">{machineInfo.modelNumber}</span>
          </summary>
          <dl className="detail-grid">
            <div><dt>{t("Serial")}</dt><dd>{machineInfo.serialNumber || "–"}</dd></div>
            <div><dt>{t("Firmware")}</dt><dd>{machineInfo.softwareVersion}</dd></div>
            <div><dt>{t("Bluetooth")}</dt><dd>{machineInfo.bluetoothVersion}</dd></div>
            <div><dt>MAC</dt><dd>{machineInfo.macAddress || "–"}</dd></div>
            <div><dt>{t("Area")}</dt><dd>{formatMm(machineInfo.maxWidth)} × {formatMm(machineInfo.maxHeight)}</dd></div>
            <div><dt>Service</dt><dd>{machineInfo.serviceCount?.toLocaleString(locale) ?? "–"}</dd></div>
            <div><dt>{t("Total stitches")}</dt><dd>{machineInfo.totalCount?.toLocaleString(locale) ?? "–"}</dd></div>
            <div><dt>{t("Job")}</dt><dd>{design?.format || "–"}</dd></div>
          </dl>
          {mode === "sim" ? (
            <div className="dev-row">
              <button type="button" className="btn btn-quiet btn-small" onClick={() => simulateError(0x60)}>
                {t("Simulate test error")}
              </button>
            </div>
          ) : null}
        </details>
      ) : null}
    </aside>
  );
}
