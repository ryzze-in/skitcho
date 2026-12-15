# Changelog

## 0.5.1 — 2026-12-15

- New Skitcho logo used for the Windows app icon, window icon, in-app branding and repository README.
- Repository branding assets added (`docs/logo.png`, source logo in `build/logo.png`).

## 0.5.0 — 2026-12-13

- Light/dark theme toggle, persisted across restarts.
- Full i18n with English as default and a German language switch; all UI, status, error, help and diagnostics texts are localised.
- Version number is always shown in the bottom-left sidebar footer and is no longer replaced by the simulation badge.
- Build and release only one standalone Windows executable; no installer/portable distinction.
- Release titles now use only the version (e.g. “Skitcho 0.5.0”).
- Standalone exe is named `Skitcho-<version>.exe` with a matching SHA-256 file.

## 0.4.0 — 2026-12-12

- Meaningful error panel now shows category, likely causes and a contextual hint in addition to the remedy steps.
- Added error diagnostics dialog with timestamp, stitch, thread colour, needle position, firmware, raw MACHINE_STATE bytes and a session error history.
- Copyable support report for Brother service or issue reports.
- Optional experimental query of the machine's unused 0x1301 error-log command, displayed as raw data.
- Error context is captured automatically when the machine reports a new error code.

## 0.3.0 — 2026-12-12

- New stitch-nudge controls while paused or after a problem: jump 5, 10 or 100 stitches forward or backward before continuing.
- Nudge panel is shown above the progress card in the monitor and uses the machine's needle-index command.
- Boundary handling: no jump before stitch 0 or beyond the pattern end; controls are disabled while a move is in flight.
- Added UI smoke coverage for stopping and nudging.

## 0.2.0 — 2026-12-12

- Multiple designs can be combined into one job and transmitted in a single upload.
- Design strip to select, remove, position and arrange items; drag the selected item directly in the hoop.
- Free rotation via angle slider/number field; +90° quick button remains.
- Reorder colour blocks with up/down arrows in the thread list; the new sequence is used for sewing and upload.
- Per-design mirror, rotation, scale and placement, persisted with the job.
- Combined layouts use absolute hoop coordinates, so multiple designs keep their relative positions.
- Updated help, screenshots and tests for multi-design jobs.

## 0.1.1 — 2026-12-12

- Fixed the vertically mirrored preview: PES/PEC, the PP1 and SVG use +Y down; the canvas had rendered Y upwards.
- Added horizontal/vertical mirroring, 90° rotation and 10 % scaling in the preview.
- Transformations are baked into the stitch coordinates sent to the machine, keeping preview and needle position in sync.
- Transform state is stored with the last job and restored after a restart.
- Transform controls are locked while a job is running.

## 0.1.0 — 2026-12-11

First public release.

- Bluetooth LE controller for the Brother Skitch PP1 (pairing, connect, status, reconnect).
- PES/PEC/DST/EXP/JEF readers and Brother PEN encoder with PP1 tie-in/tie-off behaviour.
- 70 mm / 100 mm hoop placement with drag-to-position preview.
- Upload with progress, mask trace, start/resume and physical pause detection.
- Live needle position, completed/remaining stitch rendering, progress, speed, elapsed time, ETA and remaining time.
- Thread colour list and colour-change guidance.
- Machine error codes with remedies and thread-error stitch rollback.
- Last-job persistence and automatic restore by pattern UUID.
- Offline demo machine with sample design and test error.
- German UI, Apache-2.0, Windows installer and portable exe.
