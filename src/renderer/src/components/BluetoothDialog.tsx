import { useEffect } from "react";
import { useAppStore } from "../store/useAppStore";
import { BluetoothIcon, CloseIcon, RefreshIcon } from "./Icons";

export function BluetoothDialog() {
  const open = useAppStore((state) => state.pickerOpen);
  const devices = useAppStore((state) => state.pickerDevices);
  const selecting = useAppStore((state) => state.pickerSelecting);
  const selectDevice = useAppStore((state) => state.selectDevice);
  const cancelPicker = useAppStore((state) => state.cancelPicker);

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
            <h2 id="bt-title">Skitch auswählen</h2>
            <p>Bluetooth-Geräte in der Nähe</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={cancelPicker}
            aria-label="Suche abbrechen"
            disabled={selecting}
          >
            <CloseIcon size={19} />
          </button>
        </div>

        {selecting ? (
          <div className="picker-searching">
            <span className="spinner large" />
            <strong>Verbindung wird aufgebaut …</strong>
            <span>Die Skitch bestätigt die Verbindung automatisch.</span>
          </div>
        ) : devices.length === 0 ? (
          <div className="picker-searching">
            <span className="scan-visual" aria-hidden="true">
              <span className="scan-ring" />
              <span className="scan-ring delay" />
              <BluetoothIcon size={25} />
            </span>
            <strong>Suche läuft …</strong>
            <span>
              Schalte die Skitch ein und halte die Bluetooth-Taste gedrückt, bis sie piept.
            </span>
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
                  <span className="device-connect">Verbinden</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="modal-foot">
          <span className="fineprint">
            <RefreshIcon size={14} /> Die Liste aktualisiert sich automatisch.
          </span>
          <button type="button" className="btn btn-quiet" onClick={cancelPicker} disabled={selecting}>
            Abbrechen
          </button>
        </div>
      </div>
    </div>
  );
}
