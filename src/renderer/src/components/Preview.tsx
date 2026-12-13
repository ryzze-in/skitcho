import { useEffect, useMemo, useRef, useState } from "react";
import {
  currentThreadBlock,
  progressRatio,
  sewnDesignIndex,
  useAppStore,
  usePlacement,
} from "../store/useAppStore";
import {
  MachineStatus,
  canMaskTrace,
  canResume,
  canStart,
  isBusyStatus,
  statusInfo,
} from "../lib/machine";
import { designFitsFrame, frameSizeOf, FRAME_70, FRAME_100 } from "../lib/layout";
import { formatMm } from "../lib/storage";
import {
  CheckIcon,
  CloseIcon,
  FlipHorizontalIcon,
  FlipVerticalIcon,
  GridIcon,
  MinusIcon,
  PlusIcon,
  ResetIcon,
  RotateIcon,
  SparkleIcon,
  StitchIcon,
  TargetIcon,
  UploadIcon,
} from "./Icons";
import { itemTransformedDesign, transformDesign } from "../lib/job";
import { IDENTITY_TRANSFORM } from "../lib/transform";
import { OpenFileButton } from "./OpenFileButton";
import { transformLabel } from "../lib/transform";
import { useI18n } from "../i18n/useI18n";

function visibleColor(hex: string, theme: "light" | "dark"): string {
  const value = hex.replace("#", "");
  if (value.length !== 6) return hex;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (theme === "dark") {
    if (luminance >= 0.23) return hex;
    const mix = (channel: number) => Math.round(channel + (255 - channel) * 0.48);
    return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
  }
  if (luminance <= 0.72) return hex;
  const mix = (channel: number) => Math.round(channel * 0.66);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

export function Preview() {
  const design = useAppStore((state) => state.design);
  const placement = usePlacement();
  const frame = useAppStore((state) => state.frame);
  const sewn = useAppStore(sewnDesignIndex);
  const connection = useAppStore((state) => state.connection);
  const theme = useAppStore((state) => state.theme);
  const mode = useAppStore((state) => state.mode);
  const status = useAppStore((state) => state.status);
  const machineError = useAppStore((state) => state.machineError);
  const progress = useAppStore((state) => state.progress);
  const patternInfo = useAppStore((state) => state.patternInfo);
  const uploadState = useAppStore((state) => state.uploadState);
  const uploadProgress = useAppStore((state) => state.uploadProgress);
  const foreignPattern = useAppStore((state) => state.foreignPattern);
  const currentThread = useAppStore(currentThreadBlock);
  const ratio = useAppStore(progressRatio);
  const centerDesign = useAppStore((state) => state.centerDesign);
  const setFrame = useAppStore((state) => state.setFrame);
  const loadDemoDesign = useAppStore((state) => state.loadDemoDesign);
  const { t, language, locale } = useI18n();
  const items = useAppStore((state) => state.items);
  const selectedItemId = useAppStore((state) => state.selectedItemId);
  const selectDesignItem = useAppStore((state) => state.selectDesignItem);
  const removeDesignItem = useAppStore((state) => state.removeDesignItem);
  const setItemOffset = useAppStore((state) => state.setItemOffset);
  const arrangeDesigns = useAppStore((state) => state.arrangeDesigns);
  const toggleMirror = useAppStore((state) => state.toggleMirror);
  const rotateDesign = useAppStore((state) => state.rotateDesign);
  const setRotation = useAppStore((state) => state.setRotation);
  const scaleDesign = useAppStore((state) => state.scaleDesign);
  const resetDesignTransform = useAppStore((state) => state.resetDesignTransform);
  const selectedItem = items.find((item) => item.id === selectedItemId) ?? items[0] ?? null;
  const designTransform = selectedItem?.transform ?? IDENTITY_TRANSFORM;

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{
    itemId: string;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [view, setView] = useState({ width: 0, height: 0 });
  const lastDragUpdate = useRef(0);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setView({
        width: Math.max(0, entry.contentRect.width),
        height: Math.max(0, entry.contentRect.height),
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const frameSize = frameSizeOf(frame);
  const transform = useMemo(() => {
    if (view.width < 10 || view.height < 10) {
      return { scale: 0, cx: 0, cy: 0 };
    }
    const margin = Math.min(78, Math.max(44, Math.min(view.width, view.height) * 0.1));
    const scale = Math.min(
      (view.width - margin * 2) / frameSize,
      (view.height - margin * 2) / frameSize,
    );
    return { scale, cx: view.width / 2, cy: view.height / 2 };
  }, [view.width, view.height, frameSize]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || transform.scale <= 0) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(view.width * dpr);
    canvas.height = Math.round(view.height * dpr);
    canvas.style.width = `${view.width}px`;
    canvas.style.height = `${view.height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, view.width, view.height);

    const { scale, cx, cy } = transform;
    const half = (frameSize * scale) / 2;
    const left = cx - half;
    const top = cy - half;
    const size = frameSize * scale;
    const radius = 22;

    // Hoop shadow and body.
    context.save();
    context.shadowColor = theme === "light" ? "rgba(35, 30, 20, 0.18)" : "rgba(0, 0, 0, 0.55)";
    context.shadowBlur = 36;
    context.shadowOffsetY = 16;
    context.beginPath();
    context.roundRect(left - 10, top - 10, size + 20, size + 20, radius + 8);
    context.fillStyle = theme === "light" ? "#fffdf8" : "#10151d";
    context.fill();
    context.restore();

    context.beginPath();
    context.roundRect(left - 10, top - 10, size + 20, size + 20, radius + 8);
    context.strokeStyle = theme === "light" ? "rgba(20, 24, 30, 0.18)" : "rgba(146, 238, 204, 0.28)";
    context.lineWidth = 1.2;
    context.stroke();

    context.beginPath();
    context.roundRect(left, top, size, size, radius);
    const fill = context.createLinearGradient(left, top, left + size, top + size);
    if (theme === "light") {
      fill.addColorStop(0, "#fbf8f1");
      fill.addColorStop(1, "#f3efe6");
    } else {
      fill.addColorStop(0, "#0e131a");
      fill.addColorStop(1, "#0b0f15");
    }
    context.fillStyle = fill;
    context.fill();
    context.clip();

    // 10 mm grid and center axes.
    const step = 100 * scale;
    context.lineWidth = 1;
    context.strokeStyle = theme === "light" ? "rgba(20, 24, 30, 0.07)" : "rgba(255, 255, 255, 0.035)";
    context.beginPath();
    for (let x = cx + step; x < left + size; x += step) {
      context.moveTo(x, top);
      context.lineTo(x, top + size);
    }
    for (let x = cx - step; x > left; x -= step) {
      context.moveTo(x, top);
      context.lineTo(x, top + size);
    }
    for (let y = cy + step; y < top + size; y += step) {
      context.moveTo(left, y);
      context.lineTo(left + size, y);
    }
    for (let y = cy - step; y > top; y -= step) {
      context.moveTo(left, y);
      context.lineTo(left + size, y);
    }
    context.stroke();

    context.strokeStyle = theme === "light" ? "rgba(20, 24, 30, 0.13)" : "rgba(146, 238, 204, 0.09)";
    context.setLineDash([5, 7]);
    context.beginPath();
    context.moveTo(cx, top);
    context.lineTo(cx, top + size);
    context.moveTo(left, cy);
    context.lineTo(left + size, cy);
    context.stroke();
    context.setLineDash([]);

    // Design.
    if (design) {
      const toX = (x: number) => cx + (x + (placement?.layout.moveX ?? 0)) * scale;
      const toY = (y: number) => cy + (y + (placement?.layout.moveY ?? 0)) * scale;
      const drawPass = (sewnPass: boolean) => {
        let pointIndex = 0;
        design.blocks.forEach((block) => {
          const color = visibleColor(block.color, theme);
          context.beginPath();
          context.strokeStyle = color;
          context.lineWidth = sewnPass ? 1.3 : 1;
          context.globalAlpha = sewnPass ? 0.98 : theme === "light" ? 0.32 : 0.2;
          for (const run of block.runs) {
            let previous = run.points[0];
            if (!previous) continue;
            pointIndex += 1;
            for (let i = 1; i < run.points.length; i++) {
              const point = run.points[i]!;
              pointIndex += 1;
              const isSewn = pointIndex <= sewn;
              if (isSewn === sewnPass) {
                context.moveTo(toX(previous.x), toY(previous.y));
                context.lineTo(toX(point.x), toY(point.y));
              }
              previous = point;
            }
          }
          context.stroke();
        });
        context.globalAlpha = 1;
      };
      drawPass(false);
      drawPass(true);

      // Item boxes: the selected design gets a clear, labelled outline.
      items.forEach((item) => {
        const transformed = itemTransformedDesign(item);
        const itemCenterX = (transformed.bounds.minX + transformed.bounds.maxX) / 2;
        const itemCenterY = (transformed.bounds.minY + transformed.bounds.maxY) / 2;
        const dx = item.offsetX - itemCenterX;
        const dy = item.offsetY - itemCenterY;
        const x1 = toX(transformed.bounds.minX + dx);
        const y1 = toY(transformed.bounds.minY + dy);
        const x2 = toX(transformed.bounds.maxX + dx);
        const y2 = toY(transformed.bounds.maxY + dy);
        const selected = item.id === (selectedItemId ?? items[0]?.id);
        context.strokeStyle = selected
          ? theme === "light"
            ? "rgba(13, 141, 104, 0.82)"
            : "rgba(124, 240, 198, 0.75)"
          : theme === "light"
            ? "rgba(20, 24, 30, 0.22)"
            : "rgba(255, 255, 255, 0.13)";
        context.lineWidth = selected ? 1.4 : 1;
        context.setLineDash(selected ? [6, 5] : [3, 6]);
        context.strokeRect(x1, y1, x2 - x1, y2 - y1);
        if (selected) {
          context.setLineDash([]);
          context.fillStyle = theme === "light" ? "rgba(13, 141, 104, 0.9)" : "rgba(124, 240, 198, 0.9)";
          context.font = "600 9px 'Segoe UI Variable Text', 'Segoe UI', sans-serif";
          const name = item.fileName.replace(/\.[^.]+$/, "");
          context.fillText(name, x1 + 3, Math.max(top + 11, y1 - 6));
        }
      });
      context.setLineDash([]);
    }

    // Hoop inner edge and corner marks.
    context.restore();
    context.beginPath();
    context.roundRect(left, top, size, size, radius);
    context.strokeStyle = theme === "light" ? "rgba(20, 24, 30, 0.14)" : "rgba(255, 255, 255, 0.08)";
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = theme === "light" ? "rgba(20, 24, 30, 0.48)" : "rgba(255, 255, 255, 0.28)";
    context.font = "600 11px 'Segoe UI Variable Text', 'Segoe UI', sans-serif";
    context.fillText(`${frameSize / 10} mm`, left, top - 20);
    context.textAlign = "right";
    context.fillText(mode === "sim" ? t("Demo") : t("EMBROIDERY AREA"), left + size, top - 20);
    context.textAlign = "left";
  }, [design, placement, frameSize, sewn, transform, view, mode, items, selectedItemId, theme, t]);

  const dot = (() => {
    if (connection !== "connected" || transform.scale <= 0) return null;
    if (status === MachineStatus.Initial) return null;
    const hasPosition =
      progress.currentStitch > 0 ||
      status === MachineStatus.Sewing ||
      status === MachineStatus.Pause ||
      status === MachineStatus.ColorChangeWait ||
      status === MachineStatus.SewingInterruption ||
      status === MachineStatus.SewingComplete;
    if (!hasPosition) return null;
    return {
      left: transform.cx + progress.positionX * transform.scale,
      top: transform.cy + progress.positionY * transform.scale,
      stitch: progress.currentStitch,
    };
  })();

  const needsHoming = status === MachineStatus.Initial || machineError === 0x72;
  const info = statusInfo(status, language);
  const hint = (() => {
    if (uploadState === "uploading") {
      return t("Transferring design - {progress} %", { progress: uploadProgress });
    }
    if (connection !== "connected") return t("Offline preview. Connect the Skitch to embroider.");
    if (needsHoming) return t("Remove the hoop and press Accept on the machine.");
    if (!design) return t("Open an embroidery file or load the demo flower.");
    if (foreignPattern) {
      return t("A different design is loaded on the machine. Send yours to sync the preview.");
    }
    if (uploadState !== "done") {
      return t("Drag the design to the desired position, then transfer it.");
    }
    if (canResume(status)) {
      return t("Paused. Press Start/Pause on the machine or choose Resume.");
    }
    if (status === MachineStatus.Sewing) {
      const total = patternInfo.totalStitches || design.stitchCount;
      return t("Live · stitch {current} of {total} · thread {thread}", {
        current: progress.currentStitch.toLocaleString(locale),
        total: total.toLocaleString(locale),
        thread: currentThread + 1,
      });
    }
    if (canStart(status) && status === MachineStatus.MaskTraceComplete) {
      return t("Hoop check successful. Start the job on the machine or in the app.");
    }
    if (canMaskTrace(status, progress.currentStitch > 0)) {
      return t("Run the hoop check so the machine can trace the embroidery area.");
    }
    if (status === MachineStatus.SewingComplete) {
      return t("Finished. Remove the hoop or start again.");
    }
    return t(info.hint);
  })();

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!design || uploadState === "uploading" || event.button !== 0) return;
    if (
      isBusyStatus(status) ||
      status === MachineStatus.MaskTraceLockWait ||
      status === MachineStatus.MaskTracing ||
      (progress.currentStitch > 0 && status !== MachineStatus.SewingComplete)
    ) {
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest("button")) return;

    let candidate = selectedItem;
    if (items.length > 1 && containerRef.current && transform.scale > 0) {
      const rect = containerRef.current.getBoundingClientRect();
      const worldX = (event.clientX - rect.left - transform.cx) / transform.scale;
      const worldY = (event.clientY - rect.top - transform.cy) / transform.scale;
      const hit = [...items].reverse().find((item) => {
        const transformed = itemTransformedDesign(item);
        const centerX = (transformed.bounds.minX + transformed.bounds.maxX) / 2;
        const centerY = (transformed.bounds.minY + transformed.bounds.maxY) / 2;
        const dx = item.offsetX - centerX;
        const dy = item.offsetY - centerY;
        const padding = 40;
        return (
          worldX >= transformed.bounds.minX + dx - padding &&
          worldX <= transformed.bounds.maxX + dx + padding &&
          worldY >= transformed.bounds.minY + dy - padding &&
          worldY <= transformed.bounds.maxY + dy + padding
        );
      });
      if (hit) {
        candidate = hit;
        selectDesignItem(hit.id);
      } else {
        return;
      }
    }
    if (!candidate) return;

    dragRef.current = {
      itemId: candidate.id,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: candidate.offsetX,
      offsetY: candidate.offsetY,
    };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || transform.scale <= 0) return;
    const now = performance.now();
    if (now - lastDragUpdate.current < 32) return;
    lastDragUpdate.current = now;
    const dx = (event.clientX - drag.startX) / transform.scale;
    const dy = (event.clientY - drag.startY) / transform.scale;
    setItemOffset(drag.itemId, drag.offsetX + dx, drag.offsetY + dy);
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (transform.scale > 0) {
      const dx = (event.clientX - drag.startX) / transform.scale;
      const dy = (event.clientY - drag.startY) / transform.scale;
      setItemOffset(drag.itemId, drag.offsetX + dx, drag.offsetY + dy);
    }
    dragRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const fits70 = design ? designFitsFrame(design.bounds, FRAME_70) : true;
  const fits100 = design ? designFitsFrame(design.bounds, FRAME_100) : true;
  const transformLocked =
    !design ||
    uploadState === "uploading" ||
    isBusyStatus(status) ||
    status === MachineStatus.MaskTraceLockWait ||
    status === MachineStatus.MaskTracing ||
    (progress.currentStitch > 0 && status !== MachineStatus.SewingComplete);
  const isIdentityTransform =
    Math.abs(designTransform.scale - 1) < 0.001 &&
    designTransform.rotation === 0 &&
    !designTransform.flipX &&
    !designTransform.flipY;
  const canScaleUp = (() => {
    if (!selectedItem) return false;
    const bounds = itemTransformedDesign(selectedItem).bounds;
    const width = bounds.maxX - bounds.minX;
    const height = bounds.maxY - bounds.minY;
    const ratio = (designTransform.scale + 0.1) / designTransform.scale;
    return width * ratio <= 1000 && height * ratio <= 1000;
  })();
  const canScaleDown = designTransform.scale > 0.101;

  return (
    <div className="preview-card">
      <div className="preview-toolbar">
        <div className="frame-select">
          <span className="toolbar-label">{t("Hoop")}</span>
          <div className="segmented">
            <button
              type="button"
              className={frame === FRAME_70 ? "seg active" : "seg"}
              onClick={() => setFrame(FRAME_70)}
              disabled={!fits70}
              title={!fits70 ? t("The design does not fit the 70 mm hoop") : undefined}
            >
              70 <span>mm</span>
            </button>
            <button
              type="button"
              className={frame === FRAME_100 ? "seg active" : "seg"}
              onClick={() => setFrame(FRAME_100)}
              disabled={!fits100}
            >
              100 <span>mm</span>
            </button>
          </div>
        </div>
        <div className="placement-note">
          <StitchIcon size={16} />
          <span>
            {items.length > 1
              ? t("Select a design and drag it in the hoop")
              : t("Drag the design in the hoop")}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-icon btn-quiet"
          onClick={centerDesign}
          disabled={!design}
          title={items.length > 1 ? t("Center all designs together") : t("Center design")}
        >
          <TargetIcon size={18} />
        </button>
      </div>

      {design ? (
        <div className="transform-toolbar">
          <span className="toolbar-label">{t("Alignment")}</span>
          <div className="transform-buttons">
            <button
              type="button"
              className={`tool-chip ${designTransform.flipX ? "active" : ""}`}
              onClick={() => toggleMirror("x")}
              disabled={transformLocked}
              aria-pressed={designTransform.flipX}
              title={t("Horizontal mirror (left ↔ right)")}
            >
              <FlipHorizontalIcon size={16} />
              <span>{t("Horizontal")}</span>
            </button>
            <button
              type="button"
              className={`tool-chip ${designTransform.flipY ? "active" : ""}`}
              onClick={() => toggleMirror("y")}
              disabled={transformLocked}
              aria-pressed={designTransform.flipY}
              title={t("Vertical mirror (top ↕ bottom)")}
            >
              <FlipVerticalIcon size={16} />
              <span>{t("Vertical")}</span>
            </button>
            <span className="tool-divider" />
            <div className={`rotation-control ${transformLocked ? "disabled" : ""}`}>
              <button
                type="button"
                className="tool-icon"
                onClick={() => rotateDesign(90)}
                disabled={transformLocked}
                title={t("Rotate 90° clockwise")}
              >
                <RotateIcon size={15} />
              </button>
              <input
                type="range"
                className="angle-slider"
                min={0}
                max={359}
                step={1}
                value={Math.round(designTransform.rotation)}
                onChange={(event) => setRotation(Number(event.target.value))}
                disabled={transformLocked}
                title={t("Free rotation")}
                aria-label={t("Rotation angle")}
              />
              <span className="angle-value">
                <input
                  type="number"
                  min={0}
                  max={359}
                  step={1}
                  value={Math.round(designTransform.rotation)}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (Number.isFinite(value)) setRotation(value);
                  }}
                  disabled={transformLocked}
                  aria-label={t("Rotation angle in degrees")}
                />
                <small>°</small>
              </span>
            </div>
            <span className="tool-divider" />
            <div className={`scale-control ${transformLocked ? "disabled" : ""}`} title={t("Size in 10% steps")}>
              <button
                type="button"
                className="tool-icon"
                onClick={() => scaleDesign(-0.1)}
                disabled={transformLocked || !canScaleDown}
                title={t("Decrease")}
              >
                <MinusIcon size={15} />
              </button>
              <span className="scale-value">
                {Math.round(designTransform.scale * 100)}
                <small>%</small>
              </span>
              <button
                type="button"
                className="tool-icon"
                onClick={() => scaleDesign(0.1)}
                disabled={transformLocked || !canScaleUp}
                title={canScaleUp ? t("Increase (10%)") : t("Maximum size for the 100 mm hoop reached")}
              >
                <PlusIcon size={15} />
              </button>
            </div>
            <button
              type="button"
              className="tool-chip tool-reset"
              onClick={resetDesignTransform}
              disabled={transformLocked || isIdentityTransform}
              title={t("Reset all mirrors, rotations and scaling")}
            >
              <ResetIcon size={15} />
              <span>{t("Reset")}</span>
            </button>
          </div>
          <span className="transform-state">{transformLabel(designTransform, t)}</span>
        </div>
      ) : null}

      {items.length > 0 ? (
        <div className="job-strip">
          <span className="toolbar-label">{t("Designs")}</span>
          <div className="job-chips">
            {items.map((item, index) => {
              const active = item.id === (selectedItemId ?? items[0]?.id);
              return (
                <div key={item.id} className={`job-chip ${active ? "active" : ""}`}>
                  <button
                    type="button"
                    className="job-chip-main"
                    onClick={() => selectDesignItem(item.id)}
                    title={t("Select {name}", { name: item.fileName })}
                  >
                    <span className="job-chip-number">{index + 1}</span>
                    <span className="job-chip-name">{item.fileName}</span>
                    <small>{item.source.blocks.length} F.</small>
                  </button>
                  <button
                    type="button"
                    className="job-chip-remove"
                    onClick={() => removeDesignItem(item.id)}
                    disabled={transformLocked}
                    title={t("Remove design from job")}
                  >
                    <CloseIcon size={12} />
                  </button>
                </div>
              );
            })}
          </div>
          <OpenFileButton className="tool-chip" multiple icon={false}>
            {t("+ Design")}
          </OpenFileButton>
          <button
            type="button"
            className="tool-chip"
            onClick={arrangeDesigns}
            disabled={transformLocked || items.length < 2}
            title={t("Arrange all designs inside the hoop")}
          >
            <GridIcon size={15} />
            <span>{t("Arrange")}</span>
          </button>
          <span className="job-count">
            {t(items.length === 1 ? "{count} design" : "{count} designs", { count: items.length })}
          </span>
        </div>
      ) : null}

      {needsHoming ? (
        <div className="preview-alert">
          <span className="pulse-dot" />
          <div>
            <strong>{t("Set up the machine")}</strong>
            <span>{t("Remove the hoop, press Accept on the machine and wait.")}</span>
          </div>
        </div>
      ) : null}

      {foreignPattern && uploadState !== "uploading" ? (
        <div className="preview-alert alert-neutral">
          <span className="alert-badge">INFO</span>
          <div>
            <strong>{t("Different design on the machine")}</strong>
            <span>{t("Send your designs to sync the preview with the machine.")}</span>
          </div>
        </div>
      ) : null}

      <div
        ref={containerRef}
        className={`preview-stage ${dragging ? "is-dragging" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={centerDesign}
      >
        <canvas ref={canvasRef} className="preview-canvas" />

        {!design ? (
          <div className="preview-empty">
            <div className="empty-icon">
              <StitchIcon size={34} />
            </div>
            <h3>{t("Your embroidery area is empty")}</h3>
            <p>{t("Open one or more Brother files and combine them in a single job.")}</p>
            <div className="empty-actions">
              <OpenFileButton className="btn btn-primary" multiple>
                <span>{t("Open embroidery files")}</span>
              </OpenFileButton>
              <button type="button" className="btn btn-quiet" onClick={loadDemoDesign}>
                <SparkleIcon size={17} />
                {t("Demo flower")}
              </button>
            </div>
            <span className="formats">PES · PEC · DST · EXP · JEF</span>
          </div>
        ) : null}

        {dot ? (
          <div className="needle-position" style={{ left: dot.left, top: dot.top }}>
            <span className="needle-pulse" />
            <span className="needle-cross cross-x" />
            <span className="needle-cross cross-y" />
            <span className="needle-core" />
            <span className="needle-label">{t("Stitch {stitch}", { stitch: dot.stitch.toLocaleString(locale) })}</span>
          </div>
        ) : null}

        {uploadState === "uploading" ? (
          <div className="upload-overlay">
            <div className="upload-card">
              <span className="upload-icon">
                <UploadIcon size={24} />
              </span>
              <strong>{t("Design is being transferred")}</strong>
              <span>{uploadProgress} %</span>
              <div className="progress-track">
                <span style={{ width: `${uploadProgress}%` }} />
              </div>
              <small>{t("Keep the app and the Skitch connected.")}</small>
            </div>
          </div>
        ) : null}

        {mode === "sim" ? <span className="stage-badge">{t("DEMO MODE")}</span> : null}
        {connection === "disconnected" ? <span className="stage-badge neutral">{t("OFFLINE PREVIEW")}</span> : null}
        {status === MachineStatus.SewingComplete ? (
          <div className="complete-badge">
            <CheckIcon size={16} /> {t("Finished")}
          </div>
        ) : null}
      </div>

      <div className="preview-footer">
        <div className="hint-row">
          <span className={`hint-dot tone-${info.tone}`} />
          <span>{hint}</span>
        </div>
        <div className="tiny-meta">
          {design ? <span>{formatMm(designWidth(design))} × {formatMm(designHeight(design))}</span> : null}
          {design ? <span>{t(design.blocks.length === 1 ? "{count} thread" : "{count} threads", { count: design.blocks.length })}</span> : null}
          <span>{ratio > 0 ? `${Math.round(ratio * 100)} %` : "0 %"}</span>
        </div>
      </div>
    </div>
  );
}

function designWidth(design: { bounds: { minX: number; maxX: number } }): number {
  return design.bounds.maxX - design.bounds.minX;
}

function designHeight(design: { bounds: { minY: number; maxY: number } }): number {
  return design.bounds.maxY - design.bounds.minY;
}
