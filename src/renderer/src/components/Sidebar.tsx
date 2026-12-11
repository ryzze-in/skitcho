import { useAppStore, usePlacement } from "../store/useAppStore";
import { statusInfo } from "../lib/machine";
import { WorkflowSteps } from "./WorkflowSteps";
import {
  BluetoothIcon,
  HelpIcon,
  LogoMark,
  PowerIcon,
  SparkleIcon,
} from "./Icons";

export function Sidebar() {
  const connection = useAppStore((state) => state.connection);
  const mode = useAppStore((state) => state.mode);
  const machineInfo = useAppStore((state) => state.machineInfo);
  const deviceLabel = useAppStore((state) => state.deviceLabel);
  const status = useAppStore((state) => state.status);
  const connectionError = useAppStore((state) => state.connectionError);
  const appVersion = useAppStore((state) => state.appVersion);
  const connectBle = useAppStore((state) => state.connectBle);
  const startSimulator = useAppStore((state) => state.startSimulator);
  const disconnect = useAppStore((state) => state.disconnect);
  const setShowHelp = useAppStore((state) => state.setShowHelp);
  const placement = usePlacement();
  const design = useAppStore((state) => state.design);
  const info = statusInfo(status);
  const connected = connection === "connected";

  return (
    <aside className="sidebar">
      <div className="brand">
        <LogoMark size={40} />
        <div className="brand-copy">
          <span className="brand-name">skitcho</span>
          <span className="brand-sub">Brother PP1 Steuerung</span>
        </div>
      </div>

      <section className={`side-card connection-card ${connected ? "is-online" : ""}`}>
        <div className="side-card-head">
          <span className="side-label">Maschine</span>
          <span className={`connection-dot ${connection}`} />
        </div>

        {connected ? (
          <>
            <div className="machine-name-row">
              <span className="machine-avatar">
                <BluetoothIcon size={17} />
              </span>
              <div>
                <strong>{machineInfo?.modelNumber || "Brother Skitch"} </strong>
                <span className="machine-device-label">
                  {mode === "sim" ? "Demo-Modus" : deviceLabel}
                </span>
              </div>
            </div>
            <div className={`side-status tone-${info.tone}`}>
              <span className="status-dot" />
              {info.label}
            </div>
            <dl className="mini-facts">
              <div>
                <dt>Firmware</dt>
                <dd>{machineInfo?.softwareVersion ?? "–"}</dd>
              </div>
              <div>
                <dt>Serie</dt>
                <dd>{machineInfo?.serialNumber || "–"}</dd>
              </div>
              <div>
                <dt>Fläche</dt>
                <dd>
                  {machineInfo ? `${machineInfo.maxWidth / 10} × ${machineInfo.maxHeight / 10} mm` : "–"}
                </dd>
              </div>
            </dl>
            {placement && design ? (
              <div className="sidebar-placement">
                {placement.bounds.maxX - placement.bounds.minX > 0
                  ? `${((placement.bounds.maxX - placement.bounds.minX) / 10).toFixed(1)} × ${(
                      (placement.bounds.maxY - placement.bounds.minY) /
                      10
                    ).toFixed(1)} mm`
                  : null}
              </div>
            ) : null}
            <button type="button" className="btn btn-quiet btn-block" onClick={() => void disconnect()}>
              <PowerIcon size={16} />
              Verbindung trennen
            </button>
          </>
        ) : (
          <>
            <div className="connect-illustration" aria-hidden="true">
              <span className="connect-ring ring-1" />
              <span className="connect-ring ring-2" />
              <span className="connect-core">
                <BluetoothIcon size={22} />
              </span>
            </div>
            <p className="side-copy">
              {connection === "connecting"
                ? "Bluetooth-Gerät wird gesucht …"
                : "Skitch einschalten, Bluetooth-Taste lange drücken und verbinden."}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => void connectBle()}
              disabled={connection === "connecting"}
            >
              <BluetoothIcon size={17} />
              {connection === "connecting" ? "Suche läuft …" : "Mit Skitch verbinden"}
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-block"
              onClick={() => void startSimulator()}
              disabled={connection === "connecting"}
            >
              <SparkleIcon size={16} />
              Demo-Modus starten
            </button>
            <p className="fineprint">Artspira muss geschlossen sein – die Skitch spricht immer nur mit einer App.</p>
          </>
        )}

        {connectionError ? <div className="inline-error">{connectionError}</div> : null}
      </section>

      <WorkflowSteps />

      <div className="sidebar-footer">
        {mode === "sim" ? <span className="sim-badge">SIMULATION</span> : <span className="fineprint">v{appVersion}</span>}
        <button type="button" className="icon-btn" onClick={() => setShowHelp(true)} title="Hilfe & Info">
          <HelpIcon size={18} />
        </button>
      </div>
    </aside>
  );
}
