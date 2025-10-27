// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts

import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("electronAPI", {
  onSpeedUpdate: (callback: (data: any) => void) => {
    ipcRenderer.on("speed-update", (_event, data) => callback(data));
  },
});
