import { app, BrowserWindow, ipcMain, session, shell, protocol } from "electron";
import { promises as fs } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const isDev = !app.isPackaged;
const isWindows = process.platform === "win32";

// Web Bluetooth is still behind a flag in Electron. The renderer talks to the
// machine through navigator.bluetooth, exactly like the official Artspira web
// stack does. The main process only provides the device picker UI events.
app.commandLine.appendSwitch("enable-web-bluetooth", "true");
app.commandLine.appendSwitch("enable-experimental-web-platform-features");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "app",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: false,
      bypassCSP: false,
    },
  },
]);

if (process.env.SKITCHO_USER_DATA) {
  app.setPath("userData", process.env.SKITCHO_USER_DATA);
}

let mainWindow: BrowserWindow | null = null;
let deviceSelectionCallback: ((deviceId: string) => void) | null = null;

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".wasm": "application/wasm",
};

async function registerAppProtocol(): Promise<void> {
  const rendererRoot = resolve(__dirname, "../renderer");

  protocol.handle("app", async (request) => {
    try {
      const url = new URL(request.url);
      let pathname = decodeURIComponent(url.pathname);
      if (!pathname || pathname === "/") pathname = "/index.html";

      const target = resolve(join(rendererRoot, normalize(pathname)));
      if (target !== rendererRoot && !target.startsWith(rendererRoot + sep)) {
        return new Response("Forbidden", { status: 403 });
      }

      const data = await fs.readFile(target);
      const type = MIME[extname(target).toLowerCase()] ?? "application/octet-stream";
      return new Response(data, {
        headers: {
          "Content-Type": type,
          "Cache-Control": "no-cache",
          "Cross-Origin-Opener-Policy": "same-origin",
          "Cross-Origin-Resource-Policy": "same-origin",
        },
      });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
}

function sendDeviceList(devices: Array<{ deviceId: string; deviceName: string }>): void {
  mainWindow?.webContents.send("bluetooth:device-list", devices);
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 940,
    minWidth: 1180,
    minHeight: 760,
    show: false,
    backgroundColor: "#0c0e13",
    autoHideMenuBar: true,
    title: `Skitcho`,
    icon: join(__dirname, "../../build/icon.png"),
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.on("closed", () => {
    mainWindow = null;
    deviceSelectionCallback = null;
  });

  // Electron does not show Chromium's native Bluetooth picker. Forward the
  // continuously-updated device list to our own picker and answer the native
  // callback when the user makes a choice.
  mainWindow.webContents.on("select-bluetooth-device", (event, deviceList, callback) => {
    event.preventDefault();
    deviceSelectionCallback = callback;
    sendDeviceList(
      deviceList.map((device) => ({
        deviceId: device.deviceId,
        deviceName: device.deviceName || "Unbenanntes Bluetooth-Gerät",
      })),
    );
  });

  // Windows asks for a pairing confirmation on the first connection. The
  // Skitch uses Just Works pairing, so confirming is safe and matches what
  // Artspira does. The user can still reject the device in the app.
  mainWindow.webContents.session.setBluetoothPairingHandler((_details, callback) => {
    callback({ confirmed: true });
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    const current = mainWindow?.webContents.getURL() ?? "";
    if (url !== current) event.preventDefault();
  });

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    void mainWindow.loadURL("app://bundle/index.html");
  }

  // Used by scripts/screenshot.mjs so the README can show the real UI.
  if (process.env.SKITCHO_SCREENSHOT) {
    mainWindow.webContents.once("did-finish-load", () => {
      setTimeout(async () => {
        try {
          const image = await mainWindow!.webContents.capturePage();
          await fs.writeFile(process.env.SKITCHO_SCREENSHOT!, image.toPNG());
        } catch (error) {
          console.error("[screenshot]", error);
        } finally {
          app.quit();
        }
      }, Number(process.env.SKITCHO_SCREENSHOT_DELAY ?? 2400));
    });
  }
}

app.whenReady().then(async () => {
  app.setAppUserModelId("in.ryzze.skitcho");

  if (!isDev || !process.env.ELECTRON_RENDERER_URL) {
    await registerAppProtocol();
  }

  // Web Bluetooth needs the permission to be granted. Everything else stays
  // denied; the app has no use for camera, microphone or geolocation.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    // Electron's public permission union does not list Web Bluetooth yet.
    callback((permission as string) === "bluetooth" || (permission as string) === "bluetooth-scanning");
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (!isWindows && process.platform !== "darwin") app.quit();
  else if (isWindows) app.quit();
});

ipcMain.on("bluetooth:select-device", (_event, deviceId: string) => {
  if (deviceSelectionCallback) {
    deviceSelectionCallback(deviceId);
    deviceSelectionCallback = null;
  }
});

ipcMain.on("bluetooth:cancel", () => {
  if (deviceSelectionCallback) {
    deviceSelectionCallback("");
    deviceSelectionCallback = null;
  }
});

ipcMain.handle("app:version", () => app.getVersion());
ipcMain.handle("app:open-external", (_event, url: string) => {
  if (/^https?:/i.test(url)) return shell.openExternal(url);
  return Promise.resolve();
});

// Make sure a second instance focuses the existing window instead of starting
// a second Bluetooth controller (the Skitch only talks to one app at a time).
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// Keep the TypeScript import used in dev builds where pathToFileURL may be
// handy for diagnostics.
void pathToFileURL;
