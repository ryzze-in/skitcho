<p align="center">
  <img src="docs/logo.png" alt="Skitcho logo" width="160" height="160" />
</p>

# Skitcho

**Standalone Windows controller for the Brother Skitch PP1.**
Bluetooth upload, live stitch preview, remaining-time estimate and clear error guidance — without Artspira and without a subscription.

[![Build Windows app](https://github.com/ryzze-in/skitcho/actions/workflows/build.yml/badge.svg)](https://github.com/ryzze-in/skitcho/actions/workflows/build.yml)
[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-7cf0c6.svg)](LICENSE)

![Skitcho live sewing preview](docs/screen-sewing.png)

## Features

- **Direct Bluetooth LE connection** to the Brother Skitch PP1.
- **Open the usual embroidery files**: PES, PEC, DST, EXP and JEF.
- **Combine multiple designs** in one job, place each one independently and send them in a single transmission.
- **Accurate preview of the stitch image**, including thread colours and jumps.
- **Placement in the hoop** by dragging the selected design, with 70 mm and 100 mm frames and an auto-arrange helper.
- **Mirror, rotate freely and scale** the selected design directly in the preview; transformations are baked into the stitches sent to the machine.
- **Reorder thread colours** with the arrows in the thread list to change the sewing sequence.
- **Stitch nudge** while paused or after a thread problem: jump 5, 10 or 100 stitches forward/backward before continuing.
- **Upload with live progress**, including the PP1's internal PEN conversion and lock stitches.
- **Mask trace and sewing control** directly from the app.
- **Live needle position** on the preview while the machine sews.
- **Progress, stitch count, elapsed time, speed, ETA and estimated remaining time**.
- **Current and next thread colour**, with a colour-block list.
- **English and German UI**, English by default, switchable at any time and remembered across restarts.
- **Light and dark theme**, switchable at any time and remembered across restarts.
- **Error codes translated into plain language**, with likely causes, step-by-step remedies, contextual diagnostics and optional stitch rollback after thread errors.
- **Error diagnosis**: timestamp, stitch, thread, needle position, firmware, raw machine bytes, session error history and a copyable support report; optional experimental device error-log query.
- **Reconnect support**: the last uploaded job is stored locally and restored when the machine is still on the same pattern.
- **Demo mode**: the full workflow, including stitching and pause, can be tried without hardware.
- **No account, no cloud, no telemetry.** Everything stays on the PC.

| Uploaded | Paused |
| --- | --- |
| ![Uploaded and ready](docs/screen-uploaded.png) | ![Paused](docs/screen-paused.png) |

## Requirements

- Windows 10 or Windows 11, x64
- Bluetooth LE (the built-in adapter of most notebooks works)
- Brother Skitch PP1, powered on
- Artspira must not be connected to the machine at the same time — the PP1 talks to one app at a time.

## Install & run

Download the latest release from the [releases page](https://github.com/ryzze-in/skitcho/releases):

- **`Skitcho-<version>.exe`** — standalone Windows executable, no installation required.

The build is not code-signed; Windows SmartScreen may ask for confirmation. The complete source is in this repository and the build workflow is public.

### First connection

1. Turn the Skitch on.
2. Press and hold the Bluetooth button on the machine until it beeps.
3. Click **Connect to Skitch** (**Mit Skitch verbinden** in German) and choose the machine from the list.
4. On the first connection Windows may ask to pair. Skitcho confirms the Just-Works pairing automatically.
5. If the machine does not answer, pair it once in the Windows Bluetooth settings and try again.

> The machine only answers an app after it has been paired. If the connection succeeds but every reply is empty, open **Windows Settings → Bluetooth & devices**, pair the “PP1” device there and reconnect.

## Workflow

Skitcho walks through the same eight steps as the machine:

1. **Verbinden** — Bluetooth connection.
2. **Aufstellen** — remove the hoop, press **Accept** on the machine.
3. **Design wählen** — open PES/PEC/DST/EXP/JEF or load the sample flower.
4. **Platzieren** — drag the design inside the hoop; switch between 70 mm and 100 mm frames.
5. **Übertragen** — send the design over Bluetooth.
6. **Rahmen prüfen** — let the machine trace the outline; press **Accept** on the device when asked.
7. **Sticken** — start from the app, then press **Start/Pause** on the machine.
8. **Fertig** — remove the hoop, repeat the job or load a new design.

### Placement, multiple designs and orientation

Drag the selected design inside the hoop, switch between the 70 mm and 100 mm frames, and use the **Ausrichtung** toolbar to mirror horizontally/vertically, rotate freely with the angle slider (or in 90° steps) and scale in 10 % steps. The transformations are applied to the stitch coordinates before the PEN upload, so preview and machine agree. While a job is running, the tools are locked. In the file/preview coordinate system +Y points down, matching PES/PEC, SVG and the PP1.

Add several files with **Designs hinzufügen** or drag & drop. The design strip below the preview shows every item; select one to move/rotate/scale it, remove it with ×, or use **Anordnen** to lay all items out inside the frame. The arrows next to the thread colours change the sewing order of the colour blocks. All designs are combined into one PEN stream and transmitted in one upload.

### Start and pause

The app sends the PP1's start/resume command and then monitors the machine. The physical **Start/Pause** button on the Skitch is also the only way to pause: the reverse-engineered protocol has no remote-stop command, and stopping a needle remotely would not be safe.

Clicking **Pausieren** in Skitcho therefore opens a short guide. As soon as the machine is paused, Skitcho detects it, freezes the stitch position and offers **Weitersticken**. In demo mode the pause button works directly.

If a thread breaks or the pattern needs a small correction, the **Stichposition korrigieren** panel appears in the monitor. While the machine is paused or interrupted, jump **5, 10 or 100 stitches** forward or backward with one click. The new position is sent to the machine before continuing with **Weitersticken**.

![Stitch position correction](docs/screen-nudge.png)

### Errors

Errors reported by the machine are shown with their code, a description, likely causes and concrete steps. Thread errors (upper thread, bobbin, start thread) additionally offer a stitch rollback so the gap can be sewn over. **Fehler quittieren** sends the machine's clear command; some errors still require the physical **Accept** button.

The PP1 only transmits a single error byte — not a free-text cause or sensor log. **Details & Diagnose** therefore adds what can be determined around the error: timestamp, stitch number, thread colour, needle position, firmware, raw `MACHINE_STATE` bytes, a session error history and a copyable support report. An experimental button queries the machine's unused `0x1301` error-log command and shows any raw reply without interpreting it.

![Error guidance with causes](docs/screen-error.png)

![Error diagnostics](docs/screen-diagnostics.png)

## Supported file formats

| Format | Reading | Notes |
| --- | --- | --- |
| PES | ✅ | Recommended. PEC stitch block and PES 5/6 thread table. |
| PEC | ✅ | Brother PEC palette. |
| DST | ✅ | Tajima; colours from `TC` header when present, otherwise a stand-in palette. |
| EXP | ✅ | Melco expanded. |
| JEF | ✅ | Janome. |
| PHX / PHC | ❌ | Proprietary Brother formats; export as PES. |

The PP1 does not accept PES directly over Bluetooth. Skitcho converts the stitches to Brother's internal **PEN** stream, adds the PP1's tie-in/tie-off stitches and sends it in 500-byte chunks. This conversion is ported from the reverse-engineering work of [Respira](https://github.com/jhbruhn/respira) and [ZigZag](https://github.com/simpsoka/zigzag).

## Demo mode

No machine nearby? Click **Demo-Modus** in the sidebar. A local simulated PP1 walks through the same states, uploads the sample flower and streams synthetic stitch progress. All controls, the live dot, remaining time, pause and error panel can be tested. A **Testfehler auslösen** button is available under **Maschinen-Info** in demo mode.

## Build from source

Requirements: Node.js 22+, npm, Windows (for packaging). Python 3 + Pillow are only needed to regenerate the icon.

```powershell
npm install --legacy-peer-deps
npm run dev          # development window with HMR
npm test             # protocol/encoder/file-format tests
npm run build        # typecheck + production bundle
npm run dist         # standalone exe + SHA-256 in release/
```

The `--legacy-peer-deps` flag avoids an npm 10 peer-resolution bug; newer npm versions usually work without it.

### Project layout

```
src/main/                 Electron main process, Web Bluetooth picker, app:// protocol
src/preload/              safe IPC bridge
src/renderer/src/lib/     PES/PEC/DST/EXP/JEF readers, PEN encoder, BLE, layout, errors
src/renderer/src/store/   workflow, polling, persistence
src/renderer/src/…        React UI, canvas preview, dialogs
test/                     fixture-based parser and encoder tests
docs/protocol.md          Bluetooth/PEN protocol notes
```

### How it works

- The renderer uses the Chromium **Web Bluetooth API**. Electron's native device chooser is replaced by an in-app picker via `select-bluetooth-device`.
- Commands are serialized in a queue; polling runs at 700 ms while sewing and 1.5 s when idle.
- The PEN encoder records which design stitch each machine stitch belongs to, which makes the sewn/remaining preview and the live position mapping possible.
- The last job (design, layout, pattern UUID) is stored in `localStorage` and restored if the UUID reported by the machine matches.

More details: [docs/protocol.md](docs/protocol.md).

## Limitations

- **Pausing is physical.** See above.
- The PP1 only accepts one BLE client. Close Artspira on phones/tablets.
- Very large designs above the 100 × 100 mm frame are rejected before upload.
- The app cannot retrieve a design that was uploaded by another app; it can monitor the machine but not visualise that pattern.
- The BLE protocol is reverse-engineered and not supported by Brother. Firmware changes could break it.
- Builds are unsigned. SmartScreen warnings are expected.

## Privacy

Skitcho does not use the network. No account, no analytics, no update checks. The only persistent data is the last uploaded job in the app's local storage.

## Credits & license

Skitcho is licensed under **Apache-2.0**. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

- [Respira](https://github.com/jhbruhn/respira) by Jan-Henrik Bruhn — original reverse engineering of the PP1 BLE protocol and PEN conversion.
- [ZigZag](https://github.com/simpsoka/zigzag) — refined protocol flow, PEN lock-stitch behaviour, error descriptions and format readers.
- [pyembroidery](https://github.com/EmbroidePy/pyembroidery) by Tatarize — PEC/PES format layouts, palettes and test fixtures.

Brother and Skitch are trademarks of Brother Industries, Ltd. This project is independent and not affiliated with Brother.
