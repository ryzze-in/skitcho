import { useAppStore } from "../store/useAppStore";
import { formatMm } from "../lib/storage";
import { designHeight, designWidth } from "../lib/formats/types";
import { OpenFileButton } from "./OpenFileButton";
import { FileIcon, SparkleIcon } from "./Icons";

export function Topbar() {
  const design = useAppStore((state) => state.design);
  const fileName = useAppStore((state) => state.fileName);
  const loadDemoDesign = useAppStore((state) => state.loadDemoDesign);

  return (
    <header className="topbar">
      <div className="topbar-title">
        <span className="eyebrow">Aktueller Auftrag</span>
        <h1>{fileName || "Noch kein Design"}</h1>
        <div className="meta-row">
          {design ? (
            <>
              <span className="meta-chip format-chip">{design.format}</span>
              <span className="meta-chip">{design.stitchCount.toLocaleString("de-DE")} Stiche</span>
              <span className="meta-chip">
                {formatMm(designWidth(design))} × {formatMm(designHeight(design))}
              </span>
              <span className="meta-chip">{design.blocks.length} Farben</span>
            </>
          ) : (
            <span className="meta-muted">Öffne eine Stickdatei oder starte mit der Demo-Blume.</span>
          )}
        </div>
      </div>
      <div className="topbar-actions">
        <button type="button" className="btn btn-quiet" onClick={loadDemoDesign}>
          <SparkleIcon size={17} />
          Beispiel
        </button>
        <OpenFileButton className="btn btn-soft">
          <FileIcon size={17} />
          Datei öffnen
        </OpenFileButton>
      </div>
    </header>
  );
}
