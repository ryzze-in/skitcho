import { useAppStore } from "../store/useAppStore";
import { formatMm } from "../lib/storage";
import { designHeight, designWidth } from "../lib/formats/types";
import { OpenFileButton } from "./OpenFileButton";
import { useI18n } from "../i18n/useI18n";
import { FileIcon, ResetIcon, SparkleIcon } from "./Icons";

export function Topbar() {
  const design = useAppStore((state) => state.design);
  const fileName = useAppStore((state) => state.fileName);
  const items = useAppStore((state) => state.items);
  const loadDemoDesign = useAppStore((state) => state.loadDemoDesign);
  const clearJob = useAppStore((state) => state.clearJob);
  const { t, locale } = useI18n();

  return (
    <header className="topbar">
      <div className="topbar-title">
        <span className="eyebrow">{t("Current job")}</span>
        <h1>
          {items.length > 1
            ? t("Job of {count} designs", { count: items.length })
            : fileName || t("No design yet")}
        </h1>
        <div className="meta-row">
          {design ? (
            <>
              <span className="meta-chip format-chip">{design.format}</span>
              <span className="meta-chip">{t("{count} stitches", { count: design.stitchCount.toLocaleString(locale) })}</span>
              <span className="meta-chip">
                {formatMm(designWidth(design))} × {formatMm(designHeight(design))}
              </span>
              <span className="meta-chip">{t(design.blocks.length === 1 ? "{count} colour" : "{count} colours", { count: design.blocks.length })}</span>
              {items.length > 1 ? (
                <span className="meta-chip">{t("{count} designs", { count: items.length })}</span>
              ) : null}
            </>
          ) : (
            <span className="meta-muted">{t("Open an embroidery file or start with the demo flower.")}</span>
          )}
        </div>
      </div>
      <div className="topbar-actions">
        {items.length > 0 ? (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              if (window.confirm(t("Remove the complete job from Skitcho?"))) clearJob();
            }}
          >
            <ResetIcon size={16} />
            {t("New job")}
          </button>
        ) : null}
        <button type="button" className="btn btn-quiet" onClick={loadDemoDesign}>
          <SparkleIcon size={17} />
          {t("Example")}
        </button>
        <OpenFileButton className="btn btn-soft" multiple>
          <FileIcon size={17} />
          {t("Add designs")}
        </OpenFileButton>
      </div>
    </header>
  );
}
