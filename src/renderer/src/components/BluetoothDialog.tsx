import { useEffect } from "react";
import { useAppStore } from "../store/useAppStore";
import { useI18n } from "../i18n/useI18n";
import { BluetoothIcon, CloseIcon, RefreshIcon } from "./Icons";

export function BluetoothDialog() {
  const open = useAppStore((state) => state.pickerOpen);
  const devices = useAppStore((state) => state.pickerDevices);
  const selecting = useAppStore((state) => state.pickerSelecting);
  const selectDevice = useAppStore((state) => state.selectDevice);
  const cancelPicker = useAppStore((state) => state.cancelPicker);
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !selecting) cancelPicker();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, selecting, cancelPicker]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation">
      <div className="modal bluetooth-modal" role="dialog" aria-modal="true" aria-labelledby="bt-title">
        <div className="modal-head">
          <div className="modal-icon mint">
            <BluetoothIcon size={22} />
          </div>
          <div>
            <h2 id="bt-title">{t("Select Skitch")}</h2>
            <p>{t("Bluetooth devices nearby")}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={cancelPicker}
            aria-label={t("Cancel search")}
            disabled={selecting}
          >
            <CloseIcon size={19} />
          </button>
        </div>

        {selecting ? (
          <div className="picker-searching">
            <span className="spinner large" />
            <strong>{t("Connecting …")}</strong>
            <span>{t("The Skitch confirms the connection automatically.")}</span>
          </div>
        ) : devices.length === 0 ? (
          <div className="picker-searching">
            <span className="scan-visual" aria-hidden="true">
              <span className="scan-ring" />
              <span className="scan-ring delay" />
              <BluetoothIcon size={25} />
            </span>
            <strong>{t("Searching …")}</strong>
            <span>{t("Switch the Skitch on and hold the Bluetooth button until it beeps.")}</span>
          </div>
        ) : (
          <ul className="device-list">
            {devices.map((device) => (
              <li key={device.deviceId}>
                <button type="button" className="device-row" onClick={() => selectDevice(device.deviceId)}>
                  <span className="device-avatar">
                    <BluetoothIcon size={19} />
                  </span>
                  <span className="device-copy">
                    <strong>{device.deviceName}</strong>
                    <span>{device.deviceId.slice(-12).toUpperCase()}</span>
                  </span>
                  <span className="device-connect">{t("Connect")}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="modal-foot">
          <span className="fineprint">
            <RefreshIcon size={14} /> {t("The list updates automatically.")}
          </span>
          <button type="button" className="btn btn-quiet" onClick={cancelPicker} disabled={selecting}>
            {t("Cancel")}
          </button>
        </div>
      </div>
    </div>
  );
}
