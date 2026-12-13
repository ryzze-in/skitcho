import { useEffect } from "react";
import { useAppStore } from "../store/useAppStore";
import { useI18n } from "../i18n/useI18n";
import { CloseIcon, PauseIcon, PlayIcon } from "./Icons";

export function PauseDialog() {
  const open = useAppStore((state) => state.showPauseHelp);
  const mode = useAppStore((state) => state.mode);
  const setOpen = useAppStore((state) => state.setShowPauseHelp);
  const pause = useAppStore((state) => state.pause);
  const pressMachineButton = useAppStore((state) => state.pressMachineButton);
  const { t } = useI18n();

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
            <h2 id="pause-title">{t("Stop the machine at the Skitch")}</h2>
            <p>{t("Machine safety feature")}</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label={t("Close")}>
            <CloseIcon size={19} />
          </button>
        </div>

        <div className="pause-body">
          <p>
            {t("The Skitch cannot be stopped over Bluetooth for safety reasons. Press the physical Start/Pause button on the machine. Skitcho detects the pause automatically and freezes the position.")}
          </p>
          <div className="machine-key-visual" aria-hidden="true">
            <span className="key-glow" />
            <span className="machine-key">
              <PauseIcon size={21} />
              <span>{t("Start / Pause")}</span>
            </span>
          </div>
          <ul className="bullet-list">
            <li>{t("The needle stays at the current stitch position.")}</li>
            <li>{t("To continue, press Start/Pause on the machine again.")}</li>
            <li>{t("For a thread error, fix it first – Skitcho shows the matching steps.")}</li>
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
                {t("Pause demo")}
              </button>
              <button
                type="button"
                className="btn btn-soft"
                onClick={() => void pressMachineButton()}
              >
                <PlayIcon size={16} />
                {t("Simulate machine button")}
              </button>
            </div>
          ) : null}
        </div>

        <div className="modal-foot">
          <span className="fineprint">{t("The app cannot stop the machine remotely.")}</span>
          <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>
            {t("Understood")}
          </button>
        </div>
      </div>
    </div>
  );
}
