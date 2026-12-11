import { useEffect, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { Preview } from "./components/Preview";
import { Monitor } from "./components/Monitor";
import { ActionBar } from "./components/ActionBar";
import { BluetoothDialog } from "./components/BluetoothDialog";
import { HelpDialog } from "./components/HelpDialog";
import { PauseDialog } from "./components/PauseDialog";
import { Toast } from "./components/Toast";
import { useAppStore } from "./store/useAppStore";
import { UploadIcon } from "./components/Icons";

export default function App() {
  const init = useAppStore((state) => state.init);
  const loadDesignBytes = useAppStore((state) => state.loadDesignBytes);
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
        const file = event.dataTransfer.files?.[0];
        if (!file) return;
        const bytes = new Uint8Array(await file.arrayBuffer());
        loadDesignBytes(bytes, file.name);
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
      <Toast />

      {dragOver ? (
        <div className="drop-overlay">
          <div className="drop-card">
            <span className="drop-icon">
              <UploadIcon size={32} />
            </span>
            <strong>Stickdatei ablegen</strong>
            <span>PES, PEC, DST, EXP oder JEF</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
