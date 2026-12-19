// Jembatan aman (contextIsolation) antara halaman web dan proses utama untuk bilah judul bertema.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  platform: process.platform,
  /** Kendali jendela (tombol bergaya VS Code di DesktopTitleBar): "minimize" | "toggle-maximize" | "close". */
  windowControl: (action) => ipcRenderer.send("win", action),
  isMaximized: () => ipcRenderer.invoke("win-state"),
  onMaximized: (cb) => {
    const fn = (_e, on) => cb(!!on);
    ipcRenderer.on("maximized", fn);
    return () => ipcRenderer.removeListener("maximized", fn);
  },
  /** Dipanggil saat masuk/keluar layar penuh (F11). */
  onFullscreen: (cb) => {
    const fn = (_e, on) => cb(!!on);
    ipcRenderer.on("fullscreen", fn);
    return () => ipcRenderer.removeListener("fullscreen", fn);
  },
});
