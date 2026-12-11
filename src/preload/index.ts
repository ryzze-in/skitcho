import { contextBridge, ipcRenderer } from "electron";

export interface BluetoothDeviceChoice {
  deviceId: string;
  deviceName: string;
}

const api = {
  platform: process.platform,
  version: (): Promise<string> => ipcRenderer.invoke("app:version"),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke("app:open-external", url),
  bluetooth: {
    onDevices(callback: (devices: BluetoothDeviceChoice[]) => void): () => void {
      const listener = (_event: Electron.IpcRendererEvent, devices: BluetoothDeviceChoice[]) =>
        callback(devices);
      ipcRenderer.on("bluetooth:device-list", listener);
      return () => ipcRenderer.removeListener("bluetooth:device-list", listener);
    },
    select(deviceId: string): void {
      ipcRenderer.send("bluetooth:select-device", deviceId);
    },
    cancel(): void {
      ipcRenderer.send("bluetooth:cancel");
    },
  },
};

contextBridge.exposeInMainWorld("skitcho", api);

export type SkitchoApi = typeof api;
