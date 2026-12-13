import {
  EMPTY_PATTERN_INFO,
  EMPTY_PROGRESS,
  NO_ERROR,
  type MachineInfo,
  type PatternInfo,
  type SewingProgress,
} from "../machine";
import type { PenData } from "../formats/pen";
import { layoutPayload, type Layout } from "../layout";
import type { MachineDriver } from "./MachineDriver";
import { tr } from "../../i18n/translations";

export const SERVICE_UUID = "a76eb9e0-f3ac-4990-84cf-3a94d2426b2b";
const WRITE_CHAR_UUID = "a76eb9e2-f3ac-4990-84cf-3a94d2426b2b";
const READ_CHAR_UUID = "a76eb9e1-f3ac-4990-84cf-3a94d2426b2b";
const CHUNK_SIZE = 500;
const REPLY_TIMEOUT = 12_000;

export const Commands = {
  MACHINE_INFO: 0x0000,
  MACHINE_STATE: 0x0001,
  SERVICE_COUNT: 0x0100,
  REGULAR_INSPECTION: 0x0103,
  PATTERN_UUID_REQUEST: 0x0702,
  MASK_TRACE: 0x0704,
  LAYOUT_SEND: 0x0705,
  EMB_SEWING_INFO_REQUEST: 0x0706,
  PATTERN_SEWING_INFO: 0x0707,
  EMB_SEWING_DATA_DELETE: 0x0708,
  NEEDLE_MODE_INSTRUCTIONS: 0x0709,
  EMB_UUID_SEND: 0x070a,
  RESUME_FLAG_REQUEST: 0x070b,
  RESUME: 0x070c,
  START_SEWING: 0x070e,
  HOOP_AVOIDANCE: 0x070f,
  MASK_TRACE_1: 0x0710,
  EMB_ORG_POINT: 0x0800,
  MACHINE_SETTING_INFO: 0x0c02,
  SEND_DATA_INFO: 0x1200,
  SEND_DATA: 0x1201,
  CLEAR_ERROR: 0x1300,
  ERROR_LOG_REPLY: 0x1301,
} as const;

export class PairingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PairingError";
  }
}

export class BluetoothUnavailableError extends Error {
  constructor() {
    super(
      tr("Web Bluetooth is not available. Start Skitcho as the desktop app and switch on Bluetooth."),
    );
    this.name = "BluetoothUnavailableError";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function readInt16LE(data: Uint8Array, offset: number): number {
  const value = (data[offset] ?? 0) | ((data[offset + 1] ?? 0) << 8);
  return value > 0x7fff ? value - 0x10000 : value;
}

function readUInt16LE(data: Uint8Array, offset: number): number {
  return (data[offset] ?? 0) | ((data[offset + 1] ?? 0) << 8);
}

function readUInt32LE(data: Uint8Array, offset: number): number {
  return (
    ((data[offset] ?? 0) |
      ((data[offset + 1] ?? 0) << 8) |
      ((data[offset + 2] ?? 0) << 16) |
      ((data[offset + 3] ?? 0) << 24)) >>>
    0
  );
}

function hex(data: Uint8Array): string {
  return Array.from(data)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join(" ");
}

export class SkitchService implements MachineDriver {
  private device: BluetoothDevice | null = null;
  private server: BluetoothRemoteGATTServer | null = null;
  private writeCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private readCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private queue: Array<() => Promise<void>> = [];
  private draining = false;
  private disconnecting = false;
  private disconnectListeners = new Set<() => void>();
  private communicationListeners = new Set<(busy: boolean) => void>();
  private communicating = false;

  static available(): boolean {
    return typeof navigator !== "undefined" && "bluetooth" in navigator;
  }

  get connected(): boolean {
    return this.server?.connected ?? false;
  }

  get deviceLabel(): string {
    return this.device?.name || "Brother Skitch";
  }

  onDisconnect(callback: () => void): () => void {
    this.disconnectListeners.add(callback);
    return () => this.disconnectListeners.delete(callback);
  }

  onCommunication(callback: (busy: boolean) => void): () => void {
    this.communicationListeners.add(callback);
    callback(this.communicating);
    return () => this.communicationListeners.delete(callback);
  }

  private setCommunicating(value: boolean): void {
    if (this.communicating === value) return;
    this.communicating = value;
    for (const listener of this.communicationListeners) listener(value);
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push(async () => {
        try {
          resolve(await operation());
        } catch (error) {
          reject(error);
        }
      });
      void this.drain();
    });
  }

  private async drain(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    this.setCommunicating(true);
    while (this.queue.length > 0) {
      const operation = this.queue.shift();
      if (operation) await operation();
    }
    this.draining = false;
    this.setCommunicating(false);
  }

  async connect(): Promise<MachineInfo> {
    if (!SkitchService.available()) throw new BluetoothUnavailableError();

    this.device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [SERVICE_UUID] }],
      optionalServices: [SERVICE_UUID],
    });

    if (!this.device.gatt) throw new Error(tr("This device does not support GATT."));

    this.disconnecting = false;
    this.device.addEventListener("gattserverdisconnected", this.handleDisconnect);
    await sleep(350);

    try {
      this.server = await this.connectGatt();
      const service = await withTimeout(
        this.server.getPrimaryService(SERVICE_UUID),
        12_000,
        tr("The Skitch service was not found."),
      );
      this.writeCharacteristic = await service.getCharacteristic(WRITE_CHAR_UUID);
      this.readCharacteristic = await service.getCharacteristic(READ_CHAR_UUID);
    } catch (error) {
      await this.disconnect();
      throw error;
    }

    // An unpaired machine accepts the connection but answers with an empty
    // characteristic. A proper answer proves that pairing worked. Windows may
    // briefly report "connection already in progress" while pairing settles,
    // so give the first reply a few attempts.
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const state = await this.getMachineState();
        if (state) {
          lastError = null;
          break;
        }
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        if (!/already in progress|network|gatt|disconnect/i.test(message)) break;
        await sleep(800 * (attempt + 1));
      }
    }
    if (lastError) {
      await this.disconnect();
      const message = lastError instanceof Error ? lastError.message : String(lastError);
      if (lastError instanceof PairingError || /keine gültige antwort/i.test(message)) {
        throw new PairingError(
          tr("The machine did not answer. Pair it first: hold the Bluetooth button until it beeps, pair it in Windows Bluetooth settings and reconnect."),
        );
      }
      if (/already in progress|network|gatt|disconnect/i.test(message)) {
        throw new PairingError(
          tr("The Skitch is still connected to another device or Windows pairing is not complete. Close Artspira, wait a moment and try again."),
        );
      }
      throw new Error(
        tr("The Skitch is connected but not responding: {message}", { message }),
      );
    }

    return this.getMachineInfo();
  }

  private async connectGatt(): Promise<BluetoothRemoteGATTServer> {
    if (!this.device?.gatt) throw new Error(tr("This device does not support GATT."));
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await withTimeout(
          this.device.gatt.connect(),
          25_000,
          tr("The Bluetooth connection could not be established."),
        );
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        if (!/already in progress|network|gatt/i.test(message) || attempt === 2) break;
        await sleep(850 * (attempt + 1));
      }
    }
    throw lastError instanceof Error
      ? lastError
      : new Error(tr("The Bluetooth connection could not be established."));
  }

  private handleDisconnect = (): void => {
    if (this.disconnecting) return;
    this.server = null;
    this.writeCharacteristic = null;
    this.readCharacteristic = null;
    this.queue = [];
    this.setCommunicating(false);
    for (const listener of this.disconnectListeners) listener();
  };

  async disconnect(): Promise<void> {
    this.disconnecting = true;
    this.queue = [];
    try {
      this.server?.disconnect();
    } catch {
      // ignore
    }
    this.device?.removeEventListener("gattserverdisconnected", this.handleDisconnect);
    this.device = null;
    this.server = null;
    this.writeCharacteristic = null;
    this.readCharacteristic = null;
    this.setCommunicating(false);
  }

  private async write(command: number, payload: Uint8Array): Promise<void> {
    if (!this.writeCharacteristic) throw new Error(tr("Not connected."));
    const frame = new Uint8Array(2 + payload.length);
    frame[0] = (command >> 8) & 0xff;
    frame[1] = command & 0xff;
    frame.set(payload, 2);
    try {
      await withTimeout(
        this.writeCharacteristic.writeValueWithResponse(frame),
        REPLY_TIMEOUT,
        tr("The Skitch did not answer in time."),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (/disconnected|network/i.test(message)) {
        this.handleDisconnect();
      }
      throw error;
    }
  }

  private async writeOnly(command: number, payload: Uint8Array): Promise<void> {
    await this.write(command, payload);
    await sleep(10);
  }

  private async readOnce(): Promise<Uint8Array | null> {
    if (!this.readCharacteristic) throw new Error(tr("Not connected."));
    const value = await withTimeout(
      this.readCharacteristic.readValue(),
      REPLY_TIMEOUT,
      tr("The Skitch did not answer in time."),
    );
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }

  private async request(
    command: number,
    payload: Uint8Array = new Uint8Array(),
    allowShort = false,
  ): Promise<Uint8Array> {
    return this.enqueue(async () => {
      await this.write(command, payload);
      await sleep(50);
      let response = (await this.readOnce()) ?? new Uint8Array();
      for (const wait of [150, 400]) {
        if (response.length >= 3) break;
        await sleep(wait);
        const reread = await this.readOnce();
        if (reread) response = reread;
      }
      if (!allowShort && response.length < 3) {
        throw new PairingError(
          tr("The Skitch sent no valid answer. Check the pairing in Windows Bluetooth settings."),
        );
      }
      return response;
    });
  }

  async getMachineInfo(): Promise<MachineInfo> {
    const response = await this.request(Commands.MACHINE_INFO);
    const data = response.subarray(2);
    const decode = (start: number, end: number) =>
      new TextDecoder("ascii").decode(data.subarray(start, end)).replace(/\0.*$/s, "").trim();
    const swVersion = (data[0] ?? 0) * 256 + (data[1] ?? 0);
    const btVersion = (data[24] ?? 0) * 256 + (data[25] ?? 0);
    const maxWidth = (data[29] ?? 0) | ((data[30] ?? 0) << 8);
    const maxHeight = (data[31] ?? 0) | ((data[32] ?? 0) << 8);
    const macAddress = Array.from(data.subarray(16, 22))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join(":")
      .toUpperCase();

    const info: MachineInfo = {
      serialNumber: decode(2, 11),
      modelNumber: decode(39, 50) || "PP1",
      softwareVersion: `${(swVersion / 100).toFixed(2)}.${data[35] ?? 0}`,
      bluetoothVersion: btVersion,
      maxWidth: maxWidth || 1000,
      maxHeight: maxHeight || 1000,
      macAddress,
    };

    try {
      const counts = await this.getServiceCount();
      info.serviceCount = counts.serviceCount;
      info.totalCount = counts.totalCount;
    } catch {
      // Not essential.
    }
    return info;
  }

  async getServiceCount(): Promise<{ serviceCount: number; totalCount: number }> {
    const response = await this.request(Commands.SERVICE_COUNT);
    const data = response.subarray(2);
    return {
      serviceCount: readUInt32LE(data, 0),
      totalCount: readUInt32LE(data, 4),
    };
  }

  async getMachineState(): Promise<{ status: number; error: number; raw: Uint8Array }> {
    const response = await this.request(Commands.MACHINE_STATE);
    return {
      status: response[2]!,
      error: response[4] ?? NO_ERROR,
      raw: response,
    };
  }

  async getPatternInfo(): Promise<PatternInfo> {
    const response = await this.request(Commands.EMB_SEWING_INFO_REQUEST);
    const data = response.subarray(2);
    if (data.length < 14) return { ...EMPTY_PATTERN_INFO };
    return {
      boundLeft: readInt16LE(data, 0),
      boundTop: readInt16LE(data, 2),
      boundRight: readInt16LE(data, 4),
      boundBottom: readInt16LE(data, 6),
      totalTime: readUInt16LE(data, 8),
      totalStitches: readUInt16LE(data, 10),
      speed: readUInt16LE(data, 12),
    };
  }

  async getProgress(): Promise<SewingProgress> {
    const response = await this.request(Commands.PATTERN_SEWING_INFO);
    const data = response.subarray(2);
    if (data.length < 10) return { ...EMPTY_PROGRESS };
    return {
      currentStitch: readUInt16LE(data, 0),
      currentTime: readInt16LE(data, 2),
      stopTime: readInt16LE(data, 4),
      positionX: readInt16LE(data, 6),
      positionY: readInt16LE(data, 8),
    };
  }

  async getPatternUuid(): Promise<Uint8Array | null> {
    try {
      const response = await this.request(Commands.PATTERN_UUID_REQUEST);
      const uuid = response.subarray(2, 18);
      if (uuid.length < 16) return null;
      if (uuid.every((byte) => byte === 0)) return null;
      return new Uint8Array(uuid);
    } catch {
      return null;
    }
  }

  async deletePattern(): Promise<void> {
    await this.request(Commands.EMB_SEWING_DATA_DELETE, new Uint8Array(), true);
  }

  async getSettings(): Promise<Uint8Array> {
    const response = await this.request(Commands.MACHINE_SETTING_INFO, new Uint8Array(), true);
    return response.subarray(2);
  }

  async startMaskTrace(): Promise<void> {
    await this.getSettings();
    await this.request(Commands.MASK_TRACE, new Uint8Array([0x00]), true);
  }

  async startSewing(): Promise<void> {
    await this.request(Commands.START_SEWING, new Uint8Array(), true);
  }

  async resumeSewing(): Promise<void> {
    await this.request(Commands.START_SEWING, new Uint8Array(), true);
  }

  async setStitchIndex(index: number): Promise<void> {
    const payload = new Uint8Array(2);
    payload[0] = index & 0xff;
    payload[1] = (index >> 8) & 0xff;
    await this.request(Commands.NEEDLE_MODE_INSTRUCTIONS, payload, true);
  }

  async clearError(): Promise<void> {
    await this.request(Commands.CLEAR_ERROR, new Uint8Array(), true);
  }

  async readErrorLog(): Promise<Uint8Array> {
    return this.request(Commands.ERROR_LOG_REPLY, new Uint8Array(), true);
  }

  async upload(
    pen: PenData,
    layout: Layout,
    uuid: Uint8Array,
    onProgress: (progress: number) => void,
  ): Promise<void> {
    await this.deletePattern();

    let checksum = 0;
    for (const byte of pen.bytes) checksum = (checksum + byte) & 0xffff;
    const info = new Uint8Array(7);
    info[0] = 0x03;
    info[1] = pen.bytes.length & 0xff;
    info[2] = (pen.bytes.length >> 8) & 0xff;
    info[3] = (pen.bytes.length >> 16) & 0xff;
    info[4] = (pen.bytes.length >> 24) & 0xff;
    info[5] = checksum & 0xff;
    info[6] = (checksum >> 8) & 0xff;

    const infoResponse = await this.request(Commands.SEND_DATA_INFO, info);
    if (infoResponse[2] !== 0x00) {
      throw new Error(
        tr("The machine rejected the data (status {status}).", {
          status: `0x${infoResponse[2]!.toString(16).padStart(2, "0")}`,
        }),
      );
    }

    const chunks: Array<{ offset: number; payload: Uint8Array }> = [];
    for (let offset = 0; offset < pen.bytes.length; offset += CHUNK_SIZE) {
      const chunk = pen.bytes.subarray(offset, Math.min(offset + CHUNK_SIZE, pen.bytes.length));
      const payload = new Uint8Array(4 + chunk.length + 1);
      payload[0] = offset & 0xff;
      payload[1] = (offset >> 8) & 0xff;
      payload[2] = (offset >> 16) & 0xff;
      payload[3] = (offset >> 24) & 0xff;
      payload.set(chunk, 4);
      let chunkChecksum = 0;
      for (const byte of chunk) chunkChecksum = (chunkChecksum + byte) & 0xff;
      payload[4 + chunk.length] = chunkChecksum;
      chunks.push({ offset, payload });
    }

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i]!;
      await this.enqueue(async () => {
        await this.writeOnly(Commands.SEND_DATA, chunk.payload);
      });
      onProgress((i + 1) / chunks.length);
    }

    await sleep(500);
    await this.request(Commands.LAYOUT_SEND, layoutPayload(layout), true);

    const uuidResponse = await this.request(Commands.EMB_UUID_SEND, uuid);
    if (uuidResponse[2] !== 0x00) {
      throw new Error(
        tr("The machine rejected the design (status {status}).", {
          status: `0x${uuidResponse[2]!.toString(16).padStart(2, "0")}`,
        }),
      );
    }
  }
}

export function randomUuid(): Uint8Array {
  const uuid = new Uint8Array(16);
  crypto.getRandomValues(uuid);
  return uuid;
}

export function uuidToString(uuid: Uint8Array): string {
  return Array.from(uuid)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function uuidFromString(value: string): Uint8Array | null {
  if (!/^[0-9a-f]{32}$/i.test(value)) return null;
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    bytes[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export { hex };
