import { useEffect, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { Preview } from "./components/Preview";
import { Monitor } from "./components/Monitor";
import { ActionBar } from "./components/ActionBar";
import { BluetoothDialog } from "./components/BluetoothDialog";
import { HelpDialog } from "./components/HelpDialog";
import { PauseDialog } from "./components/PauseDialog";
import { DiagnosticsDialog } from "./components/DiagnosticsDialog";
import { Toast } from "./components/Toast";
import { useAppStore } from "./store/useAppStore";
import { useI18n } from "./i18n/useI18n";
import { UploadIcon } from "./components/Icons";

export default function App() {
  const init = useAppStore((state) => state.init);
  const addDesignFiles = useAppStore((state) => state.addDesignFiles);
  const { t } = useI18n();
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    init();
  }, [init]);

  return (
    <div
      className="app-shell"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragOver(false);
      }}
      onDrop={async (event) => {
        event.preventDefault();
        setDragOver(false);
        const files = Array.from(event.dataTransfer.files ?? []);
        if (files.length === 0) return;
        const payload = await Promise.all(
          files.map(async (file) => ({
            bytes: new Uint8Array(await file.arrayBuffer()),
            fileName: file.name,
          })),
        );
        addDesignFiles(payload);
      }}
    >
      <Sidebar />
      <main className="main">
        <Topbar />
        <div className="content">
          <Preview />
          <Monitor />
        </div>
        <ActionBar />
      </main>

      <BluetoothDialog />
      <HelpDialog />
      <PauseDialog />
      <DiagnosticsDialog />
      <Toast />

      {dragOver ? (
        <div className="drop-overlay">
          <div className="drop-card">
            <span className="drop-icon">
              <UploadIcon size={32} />
            </span>
            <strong>{t("Drop embroidery file(s)")}</strong>
            <span>PES, PEC, DST, EXP oder JEF</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
