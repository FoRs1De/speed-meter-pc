import { app, BrowserWindow, Tray, Menu, nativeImage } from "electron";
import si, { Systeminformation } from "systeminformation";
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
let selectedInterface: string | null = null; // Selected network interface
let availableInterfaces: Array<{ iface: string; name: string }> = []; // List of available interfaces with friendly names
let contextMenu: Menu | null = null; // Store reference to context menu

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
    show: false, // Don't show window on startup - only tray icon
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
      // Find the selected interface or use the first one
      let stats = networkStats[0];

      if (selectedInterface) {
        const selectedStats = networkStats.find(
          (stat) => stat.iface === selectedInterface
        );
        if (selectedStats) {
          stats = selectedStats;
        }
      }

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

// Get friendly name for network interface
function getFriendlyName(
  iface: string,
  ifaceDetails: Systeminformation.NetworkInterfacesData | undefined
): string {
  // Check if it's a WiFi/wireless interface
  const isWiFi =
    ifaceDetails?.type === "wireless" ||
    iface.toLowerCase().includes("wi-fi") ||
    iface.toLowerCase().includes("wifi") ||
    iface.toLowerCase().includes("wlan") ||
    (iface.toLowerCase().startsWith("en") && ifaceDetails?.type !== "wired");

  // Check if it's ethernet/wired
  const isEthernet =
    ifaceDetails?.type === "wired" ||
    iface.toLowerCase().includes("ethernet") ||
    iface.toLowerCase().includes("eth");

  // Return friendly name based on type
  if (isWiFi) {
    return "WiFi";
  } else if (isEthernet) {
    return "Ethernet";
  } else if (iface.includes("bridge")) {
    return `Bridge (${iface})`;
  } else if (iface.includes("lo") || iface.includes("loopback")) {
    return "Loopback";
  }

  // Default: return the interface name
  return iface;
}

// Get list of available network interfaces
async function getNetworkInterfaces() {
  try {
    const [networkStats, networkInterfaces] = await Promise.all([
      si.networkStats(),
      si.networkInterfaces(),
    ]);

    // Create a map of interface details for quick lookup
    const ifaceDetailsMap = new Map<
      string,
      Systeminformation.NetworkInterfacesData
    >();
    networkInterfaces.forEach((iface) => {
      ifaceDetailsMap.set(iface.iface, iface);
    });

    // Get friendly names for all interfaces
    availableInterfaces = networkStats.map((stat) => ({
      iface: stat.iface,
      name: getFriendlyName(stat.iface, ifaceDetailsMap.get(stat.iface)),
    }));

    // Set default interface if not already set
    if (!selectedInterface && availableInterfaces.length > 0) {
      selectedInterface = availableInterfaces[0].iface;
    }

    return availableInterfaces;
  } catch (error) {
    console.error("Error getting network interfaces:", error);
    return [];
  }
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

async function updateTrayMenu() {
  if (!tray) return;

  // Get fresh list of interfaces
  await getNetworkInterfaces();

  // Build submenu for network interfaces
  const interfaceMenuItems = availableInterfaces.map((ifaceInfo) => ({
    label: ifaceInfo.name,
    type: "radio" as const,
    checked: ifaceInfo.iface === selectedInterface,
    click: () => {
      selectedInterface = ifaceInfo.iface;
      // Reset stats when changing interface
      lastStats = { rx: 0, tx: 0, timestamp: Date.now() };
      updateTrayMenu(); // Update menu to show new selection
    },
  }));

  contextMenu = Menu.buildFromTemplate([
    {
      label: "Open Monitor",
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    { type: "separator" },
    {
      label: "Network Interface",
      submenu: interfaceMenuItems,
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

  // Initial menu creation
  updateTrayMenu();

  // Show menu on tray icon click (instead of toggling window)
  tray.on("click", () => {
    if (tray && contextMenu) {
      tray.popUpContextMenu(contextMenu);
    }
  });
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
app.on("ready", async () => {
  createWindow();
  await getNetworkInterfaces(); // Get interfaces first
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
