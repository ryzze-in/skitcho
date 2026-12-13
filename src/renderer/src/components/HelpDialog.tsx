import { useEffect } from "react";
import { useAppStore } from "../store/useAppStore";
import { useI18n } from "../i18n/useI18n";
import { CloseIcon, HelpIcon, LogoMark } from "./Icons";

export function HelpDialog() {
  const open = useAppStore((state) => state.showHelp);
  const setOpen = useAppStore((state) => state.setShowHelp);
  const appVersion = useAppStore((state) => state.appVersion);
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

  const link = (url: string) => {
    void window.skitcho?.openExternal(url);
  };

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <div className="modal-head">
          <div className="modal-icon">
            <HelpIcon size={22} />
          </div>
          <div>
            <h2 id="help-title">{t("Help & info")}</h2>
            <p>Skitcho {appVersion} · Brother Skitch PP1</p>
          </div>
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label={t("Close")}>
            <CloseIcon size={19} />
          </button>
        </div>

        <div className="help-body">
          <section>
            <h3>{t("Quick start")}</h3>
            <ol className="number-list">
              <li>{t("Switch on the Skitch and hold its Bluetooth button until it beeps.")}</li>
              <li>{t("Choose Connect to Skitch and select the device.")}</li>
              <li>{t("Remove the hoop and press Accept on the machine when it homes.")}</li>
              <li>{t("Open one or more designs, position them and transfer the job.")}</li>
              <li>{t("Run the hoop check, then press Start/Pause on the machine.")}</li>
            </ol>
          </section>

          <section>
            <h3>{t("Alignment & multiple designs")}</h3>
            <p>
              {t("Use the toolbar below the hoop to mirror the selected design horizontally or vertically, rotate it freely with the angle slider, and scale it in 10% steps. The changes are baked into the stitch data before sending. Reset returns to the original.")}
            </p>
            <p>
              {t("Add several files with Add designs or drag & drop. Select a design in the strip below the preview, drag it into place, use Arrange to lay everything out, or remove it with ×. The arrows in the thread list change the sewing order.")}
            </p>
            <p>
              {t("PES/PEC and the PP1 use +Y pointing down (like SVG). The preview follows the same convention, so it matches your embroidery software.")}
            </p>
          </section>

          <section>
            <h3>{t("Supported files")}</h3>
            <p>
              {t("PES and PEC are best for the Skitch. DST, EXP and JEF are also supported. PHX/PHC is not supported – export as PES. Before sending, Skitcho converts the stitches to the PP1's internal PEN format.")}
            </p>
          </section>

          <section>
            <h3>{t("Pause")}</h3>
            <p>
              {t("The Skitch can only be paused with its physical Start/Pause button for safety reasons. Skitcho detects the pause, freezes the position and can prepare Resume. A remote stop is not part of the protocol.")}
            </p>
          </section>

          <section>
            <h3>{t("Error diagnostics")}</h3>
            <p>
              {t("The PP1 only transmits an error code, not free text or a sensor cause. Skitcho adds likely causes, time, stitch, active thread, needle position, firmware and raw status bytes.")}
            </p>
            <p>
              {t("Details & diagnostics in the error panel shows the session history and lets you copy a support report. Read from device experimentally queries the undocumented 0x1301 error-log command; the raw reply is shown without interpretation.")}
            </p>
          </section>

          <section>
            <h3>{t("Correct stitch position")}</h3>
            <p>
              {t("When the machine is paused or interrupted, the monitor shows Correct stitch position. Jump 5, 10 or 100 stitches forward or backward, for example to cover a skipped area. The new stitch index is sent to the machine before you resume.")}
            </p>
          </section>

          <section>
            <h3>{t("If something goes wrong")}</h3>
            <ul className="bullet-list">
              <li>{t("The Skitch only talks to one app. Close Artspira on phones and tablets.")}</li>
              <li>{t("No answer? Remove the device in Windows Bluetooth settings, long-press the Bluetooth button and pair again.")}</li>
              <li>{t("Switch on Bluetooth on the PC and keep the Skitch in range.")}</li>
              <li>{t("Errors are read directly from the machine and shown with remedy steps.")}</li>
            </ul>
          </section>

          <section>
            <h3>{t("About Skitcho")}</h3>
            <div className="about-box">
              <LogoMark size={34} />
              <div>
                <strong>skitcho</strong>
                <span>{t("Free Windows controller for the Brother Skitch PP1. No Artspira, no account.")}</span>
              </div>
            </div>
            <p className="credits">
              {t("The PP1 Bluetooth protocol was reverse-engineered by Respira and ZigZag (Apache-2.0). PES/PEC decoding is based on pyembroidery (MIT, Tatarize). Skitcho is independent and not affiliated with Brother.")}
            </p>
          </section>
        </div>

        <div className="modal-foot">
          <span className="fineprint">Apache-2.0 · ryzze.in</span>
          <button type="button" className="btn btn-soft" onClick={() => setOpen(false)}>
            {t("Close")}
          </button>
        </div>
      </div>
    </div>
  );
}
