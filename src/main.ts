import { app, BrowserWindow, Tray, Menu, nativeImage } from "electron";
import si from "systeminformation";
import path from "node:path";
import started from "electron-squirrel-startup";

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

let tray: Tray | null = null;
let mainWindow: BrowserWindow | null = null;
let isQuitting = false;
let lastStats = { rx: 0, tx: 0, timestamp: Date.now() };

// Function to format bytes to KB/s or MB/s
function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 KB/s";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB/s`; // Kilobytes
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB/s`; // Megabytes
}

const createWindow = () => {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 400,
    height: 350,
    show: true, // Show window on startup
    frame: true,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Set initial window title
  mainWindow.setTitle("Network Speed Monitor - Starting...");

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)
    );
  }

  // Prevent window from being closed, just hide it
  mainWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });
};

async function measureSpeed() {
  try {
    const networkStats = await si.networkStats();
    const now = Date.now();
    const elapsed = (now - lastStats.timestamp) / 1000; // seconds

    if (networkStats && networkStats.length > 0) {
      const stats = networkStats[0]; // Get first active interface

      // Calculate speed (bytes per second)
      const download =
        lastStats.rx > 0
          ? (stats.rx_bytes - lastStats.rx) / elapsed / 1024 // KB/s
          : 0;
      const upload =
        lastStats.tx > 0
          ? (stats.tx_bytes - lastStats.tx) / elapsed / 1024 // KB/s
          : 0;

      // Update last stats
      lastStats = {
        rx: stats.rx_bytes,
        tx: stats.tx_bytes,
        timestamp: now,
      };

      return { download, upload };
    }
  } catch (error) {
    console.error("Error measuring speed:", error);
  }
  return { download: 0, upload: 0 };
}

// Monitor network speed continuously
function startNetworkMonitoring() {
  setInterval(async () => {
    const speeds = await measureSpeed();
    const downloadSpeed = formatBytes(speeds.download * 1024); // Convert to bytes
    const uploadSpeed = formatBytes(speeds.upload * 1024);

    // Update tray and window title
    if (tray) {
      if (process.platform === "darwin") {
        // On macOS, display speed as menu bar text
        tray.setTitle(`↓${downloadSpeed} ↑${uploadSpeed}`);
      } else {
        // On Windows/Linux, update tooltip
        tray.setToolTip(`Download: ${downloadSpeed}\nUpload: ${uploadSpeed}`);
      }
    }

    // Update window title (shows in taskbar on Windows)
    if (mainWindow && !mainWindow.isDestroyed()) {
      // Set window title to show speeds (appears in taskbar)
      mainWindow.setTitle(
        `↓${downloadSpeed} ↑${uploadSpeed} - Network Speed Monitor`
      );

      // Send to renderer
      mainWindow.webContents.send("speed-update", {
        download: downloadSpeed,
        upload: uploadSpeed,
        downloadRaw: speeds.download,
        uploadRaw: speeds.upload,
      });
    }
  }, 1000); // Update every second
}

function createTray() {
  // Create a tray icon
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);

  // On macOS, set initial title
  if (process.platform === "darwin") {
    tray.setTitle("↓0 KB/s ↑0 KB/s");
  } else {
    tray.setToolTip("Network Speed Monitor");
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Show Speed Monitor",
      click: () => {
        mainWindow?.show();
      },
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);

  // Show window on tray icon click (works on Windows/Linux)
  tray.on("click", () => {
    if (mainWindow?.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow?.show();
    }
  });
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
app.on("ready", () => {
  createWindow();
  createTray();
  startNetworkMonitoring();
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on("window-all-closed", () => {
  // Don't quit - we want the tray app to keep running
  // if (process.platform !== "darwin") {
  //   app.quit();
  // }
});

app.on("activate", () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on("before-quit", () => {
  isQuitting = true;
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
