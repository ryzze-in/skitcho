import { useAppStore, usePlacement } from "../store/useAppStore";
import { statusInfo } from "../lib/machine";
import { useI18n } from "../i18n/useI18n";
import { WorkflowSteps } from "./WorkflowSteps";
import {
  BluetoothIcon,
  HelpIcon,
  LogoMark,
  MoonIcon,
  PowerIcon,
  SparkleIcon,
  SunIcon,
} from "./Icons";

export function Sidebar() {
  const connection = useAppStore((state) => state.connection);
  const mode = useAppStore((state) => state.mode);
  const machineInfo = useAppStore((state) => state.machineInfo);
  const deviceLabel = useAppStore((state) => state.deviceLabel);
  const status = useAppStore((state) => state.status);
  const language = useAppStore((state) => state.language);
  const connectionError = useAppStore((state) => state.connectionError);
  const appVersion = useAppStore((state) => state.appVersion);
  const theme = useAppStore((state) => state.theme);
  const toggleTheme = useAppStore((state) => state.toggleTheme);
  const setLanguage = useAppStore((state) => state.setLanguage);
  const connectBle = useAppStore((state) => state.connectBle);
  const startSimulator = useAppStore((state) => state.startSimulator);
  const disconnect = useAppStore((state) => state.disconnect);
  const setShowHelp = useAppStore((state) => state.setShowHelp);
  const placement = usePlacement();
  const design = useAppStore((state) => state.design);
  const { t } = useI18n();
  const info = statusInfo(status, language);
  const connected = connection === "connected";

  return (
    <aside className="sidebar">
      <div className="brand">
        <LogoMark size={40} />
        <div className="brand-copy">
          <span className="brand-name">skitcho</span>
          <span className="brand-sub">{t("Brother PP1 controller")}</span>
        </div>
      </div>

      <section className={`side-card connection-card ${connected ? "is-online" : ""}`}>
        <div className="side-card-head">
          <span className="side-label">{t("Machine")}</span>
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
                  {mode === "sim" ? t("Demo mode") : deviceLabel}
                </span>
              </div>
            </div>
            <div className={`side-status tone-${info.tone}`}>
              <span className="status-dot" />
              {t(info.label)}
            </div>
            <dl className="mini-facts">
              <div>
                <dt>{t("Firmware")}</dt>
                <dd>{machineInfo?.softwareVersion ?? "–"}</dd>
              </div>
              <div>
                <dt>{t("Serial")}</dt>
                <dd>{machineInfo?.serialNumber || "–"}</dd>
              </div>
              <div>
                <dt>{t("Area")}</dt>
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
              {t("Disconnect")}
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
                ? t("Searching for a Bluetooth device …")
                : t("Switch on the Skitch, hold its Bluetooth button and connect.")}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => void connectBle()}
              disabled={connection === "connecting"}
            >
              <BluetoothIcon size={17} />
              {connection === "connecting" ? t("Searching …") : t("Connect to Skitch")}
            </button>
            <button
              type="button"
              className="btn btn-quiet btn-block"
              onClick={() => void startSimulator()}
              disabled={connection === "connecting"}
            >
              <SparkleIcon size={16} />
              {t("Start demo mode")}
            </button>
            <p className="fineprint">{t("Artspira must be closed – the Skitch only talks to one app at a time.")}</p>
          </>
        )}

        {connectionError ? <div className="inline-error">{connectionError}</div> : null}
      </section>

      <WorkflowSteps />

      <div className="sidebar-footer">
        <div className="footer-meta">
          <span className="version-label">v{appVersion}</span>
          {mode === "sim" ? <span className="sim-badge">SIM</span> : null}
        </div>
        <div className="footer-tools">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            title={theme === "dark" ? t("Light mode") : t("Dark mode")}
            aria-label={theme === "dark" ? t("Switch to light mode") : t("Switch to dark mode")}
          >
            {theme === "dark" ? <SunIcon size={17} /> : <MoonIcon size={17} />}
          </button>
          <button
            type="button"
            className="lang-btn"
            onClick={() => setLanguage(language === "en" ? "de" : "en")}
            title={language === "en" ? "Deutsch" : "English"}
            aria-label={language === "en" ? t("Switch to German") : t("Switch to English")}
          >
            {language === "en" ? "EN" : "DE"}
          </button>
          <button type="button" className="icon-btn" onClick={() => setShowHelp(true)} title={t("Help & info")}>
            <HelpIcon size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
}
