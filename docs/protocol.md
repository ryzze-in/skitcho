# Brother Skitch PP1 protocol notes

This document summarises the reverse-engineered protocol used by Skitcho. It is based on the public work of [Respira](https://github.com/jhbruhn/respira) and [ZigZag](https://github.com/simpsoka/zigzag) (both Apache-2.0). It is not an official Brother specification.

## Bluetooth LE

The PP1 exposes one primary service and two characteristics:

| Purpose | UUID |
| --- | --- |
| Service | `a76eb9e0-f3ac-4990-84cf-3a94d2426b2b` |
| Write (commands) | `a76eb9e2-f3ac-4990-84cf-3a94d2426b2b` |
| Read (replies) | `a76eb9e1-f3ac-4990-84cf-3a94d2426b2b` |

Commands are written **with response**. A command is two big-endian bytes (command id) followed by an optional payload. Replies are read from the read characteristic, usually 50 ms later:

```
[cmd_hi, cmd_lo, status, ...payload]
```

The machine must be paired before it answers. An unpaired PP1 accepts the GATT connection but returns an empty characteristic; that is also how Skitcho detects a missing pairing. The machine talks to one app at a time, so Artspira must be closed.

## Commands used by Skitcho

| Command | ID | Purpose |
| --- | --- | --- |
| `MACHINE_INFO` | `0x0000` | Model, serial, firmware, BLE version, max area, MAC. |
| `MACHINE_STATE` | `0x0001` | Current status (byte 2) and error code (byte 4). |
| `SERVICE_COUNT` | `0x0100` | Stitches since service / total stitches (u32 LE × 2). |
| `PATTERN_UUID_REQUEST` | `0x0702` | 16-byte UUID of the loaded pattern; all zero = none. |
| `MASK_TRACE` | `0x0704` | Payload `00`; starts the outline check. |
| `LAYOUT_SEND` | `0x0705` | 24-byte position/frame payload. |
| `EMB_SEWING_INFO_REQUEST` | `0x0706` | Bounds, total time, total stitches, speed. |
| `PATTERN_SEWING_INFO` | `0x0707` | Current stitch/time/stop-time and XY position. |
| `EMB_SEWING_DATA_DELETE` | `0x0708` | Delete the loaded pattern. |
| `NEEDLE_MODE_INSTRUCTIONS` | `0x0709` | Set stitch index (u16 LE) while paused. |
| `EMB_UUID_SEND` | `0x070a` | Store the new pattern under a 16-byte UUID. |
| `START_SEWING` | `0x070e` | Arm/resume sewing; the physical Start/Pause button starts the needle. |
| `MACHINE_SETTING_INFO` | `0x0c02` | Read settings before mask trace. |
| `SEND_DATA_INFO` | `0x1200` | Announce size + checksum. |
| `SEND_DATA` | `0x1201` | Upload a 500-byte chunk. |
| `CLEAR_ERROR` | `0x1300` | Ask the machine to clear the error state. |

## Machine status bytes

| Byte | Meaning |
| --- | --- |
| `0x00` | Initial / needs homing |
| `0x01` | Lower thread / bobbin winding |
| `0x10` | Idle / ready |
| `0x11` | Ready to sew or paused mid-sew |
| `0x12` | Receiving data |
| `0x20` | Waiting for mask trace |
| `0x21` | Mask tracing |
| `0x22` | Mask trace complete |
| `0x30` | Sewing |
| `0x31` | Sewing complete |
| `0x32` | Sewing interrupted |
| `0x40` | Waiting for thread change |
| `0x41` | Paused |
| `0x42` | Stopped (error must be resolved) |
| `0x50` | Hoop avoidance |
| `0x51` | Hoop avoidance in progress |
| `0x60` / `0x61` | Data receive states |

Error code `0xDD` means “no error”. Codes are documented in `src/renderer/src/lib/machine.ts`.

## Coordinate system

PES/PEC, SVG and the PP1 use **+Y pointing down** (screen coordinates). Skitcho's preview follows the same convention, so a design appears exactly as it does in the embroidery software. Mirroring, rotation and scaling are applied to the stitch coordinates before the PEN upload; the machine does not need to interpret separate transform fields.

## Upload sequence

1. `EMB_SEWING_DATA_DELETE`
2. `SEND_DATA_INFO` with payload:
   - `0x03`
   - total length (u32 LE)
   - 16-bit byte-sum checksum (LE)
3. `SEND_DATA` for each 500-byte chunk. Payload:
   - offset (u32 LE)
   - chunk bytes
   - 8-bit byte-sum of the chunk
   - Chunks are written without reading a reply.
4. Wait ~500 ms.
5. `LAYOUT_SEND` with 24 bytes:
   - move X, move Y, scale X, scale Y, rotate (i16 LE)
   - flip, frame (`0` = 70 mm, `1` = 100 mm)
   - top-left, bottom-right, center (i16 LE)
6. `EMB_UUID_SEND` with a random 16-byte UUID; status byte must be `0x00`.

## PEN stitch stream

The PP1 receives four bytes per stitch:

```
X: i16 LE, absolute 0.1 mm, shifted left by 3, low 3 bits = X flags
Y: i16 LE, absolute 0.1 mm, shifted left by 3, low 3 bits = Y flags
```

Flags used by Artspira/Skitcho:

- Y bit 0 (`0x01`): feed/jump, no needle penetration.
- Y bit 1 (`0x02`): cut thread.
- X value `0x03`: end of the current thread colour.
- X value `0x05`: end of the pattern.

Lock stitches (tie-in/tie-off) are generated around jumps, colour changes and the start/end of the design. Skitcho uses the refined parameters documented by ZigZag: 0.7 mm ties, three in/out pairs at a thread start, two before a colour change, one at a cut or the end. A jump longer than 5 mm is cut; shorter trims are carried and tied at both ends. The encoder also records, per machine stitch, which design stitch has been reached, enabling the live preview completion mapping.

## Error diagnostics

`MACHINE_STATE` carries only one error byte (plus status and any undocumented trailing bytes). The PP1 does not transmit a free-text cause or sensor log. Skitcho therefore stores the full raw reply, captures stitch/thread/position context when a new error appears, and builds a session history for support.

The command table contains `CLEAR_ERROR` (`0x1300`) and `ERROR_LOG_REPLY` (`0x1301`). Skitcho can query `0x1301` on explicit user request from the diagnostics dialog. Its payload/response format is not publicly documented; the raw reply is shown for diagnosis and is never interpreted automatically.

## Designed safety limits

The protocol contains no remote stop. Pausing is intentionally a physical action on the machine. Skitcho never attempts to stop the needle over Bluetooth; it only arms/resumes sewing, monitors, and adjusts the stitch index while the machine is paused.
