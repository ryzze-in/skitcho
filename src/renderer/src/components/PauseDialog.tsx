import { useEffect } from "react";
import { useAppStore } from "../store/useAppStore";
import { CloseIcon, PauseIcon, PlayIcon } from "./Icons";

export function PauseDialog() {
  const open = useAppStore((state) => state.showPauseHelp);
  const mode = useAppStore((state) => state.mode);
  const setOpen = useAppStore((state) => state.setShowPauseHelp);
  const pause = useAppStore((state) => state.pause);
  const pressMachineButton = useAppStore((state) => state.pressMachineButton);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal pause-modal" role="dialog" aria-modal="true" aria-labelledby="pause-title">
        <div className="modal-head">
          <div className="modal-icon amber">
            <PauseIcon size={21} />
          </div>
          <div>
            <h2 id="pause-title">Pausieren an der Skitch</h2>
            <p>Sicherheitsfunktion der Maschine</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Dialog schließen">
            <CloseIcon size={19} />
          </button>
        </div>

        <div className="pause-body">
          <p>
            Die Skitch lässt sich aus Sicherheitsgründen nicht über Bluetooth anhalten. Drücke die
            physische <strong>Start/Pause</strong>-Taste an der Maschine. Skitcho erkennt die Pause
            automatisch und hält die Position fest.
          </p>
          <div className="machine-key-visual" aria-hidden="true">
            <span className="key-glow" />
            <span className="machine-key">
              <PauseIcon size={21} />
              <span>Start / Pause</span>
            </span>
          </div>
          <ul className="bullet-list">
            <li>Die Nadel bleibt in der aktuellen Stichposition.</li>
            <li>Zum Fortsetzen am Gerät erneut Start/Pause drücken.</li>
            <li>Bei einem Fadenfehler zuerst den Fehler beheben – Skitcho zeigt die passenden Schritte.</li>
          </ul>
          {mode === "sim" ? (
            <div className="sim-pause-actions">
              <button
                type="button"
                className="btn btn-quiet"
                onClick={async () => {
                  await pause();
                  setOpen(false);
                }}
              >
                <PauseIcon size={16} />
                Demo pausieren
              </button>
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => void pressMachineButton()}
              >
                <PlayIcon size={16} />
                Gerätetaste simulieren
              </button>
            </div>
          ) : null}
        </div>

        <div className="modal-foot">
          <span className="fineprint">Die App kann die Maschine nicht aus der Ferne stoppen.</span>
          <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>
            Verstanden
          </button>
        </div>
      </div>
    </div>
  );
}
