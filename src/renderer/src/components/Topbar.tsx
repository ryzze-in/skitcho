import { useAppStore } from "../store/useAppStore";
import { formatMm } from "../lib/storage";
import { designHeight, designWidth } from "../lib/formats/types";
import { OpenFileButton } from "./OpenFileButton";
import { FileIcon, ResetIcon, SparkleIcon } from "./Icons";

export function Topbar() {
  const design = useAppStore((state) => state.design);
  const fileName = useAppStore((state) => state.fileName);
  const items = useAppStore((state) => state.items);
  const loadDemoDesign = useAppStore((state) => state.loadDemoDesign);
  const clearJob = useAppStore((state) => state.clearJob);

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
              {items.length > 1 ? (
                <span className="meta-chip">{items.length} Designs</span>
              ) : null}
            </>
          ) : (
            <span className="meta-muted">Öffne eine Stickdatei oder starte mit der Demo-Blume.</span>
          )}
        </div>
      </div>
      <div className="topbar-actions">
        {items.length > 0 ? (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              if (window.confirm("Den kompletten Auftrag aus Skitcho entfernen?")) clearJob();
            }}
          >
            <ResetIcon size={16} />
            Neuer Auftrag
          </button>
        ) : null}
        <button type="button" className="btn btn-quiet" onClick={loadDemoDesign}>
          <SparkleIcon size={17} />
          Beispiel
        </button>
        <OpenFileButton className="btn btn-soft" multiple>
          <FileIcon size={17} />
          Designs hinzufügen
        </OpenFileButton>
      </div>
    </header>
  );
}
