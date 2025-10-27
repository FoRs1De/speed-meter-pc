# Network Speed Monitor

A beautiful system tray application that continuously monitors and displays your network upload and download speeds.

## Features

- 📊 **Real-time Monitoring**: Updates network speed every second
- 🎨 **Modern UI**: Beautiful gradient design with animated charts
- 🔔 **System Tray**: Runs in the background with tray icon showing current speeds
- 📈 **Live Charts**: Visual representation of speed history (last 30 seconds)
- 🖱️ **Easy Access**: Click tray icon to show/hide the monitoring window

## Usage

### Starting the App

```bash
npm start
```

The app will:

1. Start and minimize to the system tray
2. Display current upload/download speeds in the tray tooltip
3. Click the tray icon to show the detailed monitoring window

### Tray Menu

Right-click the tray icon to access:

- **Show Speed Monitor**: Open the monitoring window
- **Quit**: Close the application

### Monitoring Window

The window displays:

- **Download Speed**: Green card showing current download rate
- **Upload Speed**: Blue card showing current upload rate
- **Speed Charts**: Live bar charts showing speed history

## Important Note

⚠️ **Current Implementation**: The app currently uses **simulated data** for demonstration purposes. Real network speeds are shown as random values.

### Implementing Real Network Monitoring

To monitor actual network speeds, you'll need to implement platform-specific network interface monitoring. Here are recommended approaches:

#### Option 1: Use `systeminformation` package

```bash
npm install systeminformation
```

Then update the `measureSpeed()` function in `src/main.ts`:

```typescript
import si from "systeminformation";

let lastStats = { rx: 0, tx: 0, timestamp: Date.now() };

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
```

#### Option 2: Use native OS commands

- **macOS/Linux**: Parse output from `netstat` or read from `/proc/net/dev`
- **Windows**: Use `netsh` commands or Windows Performance Counters

## Building

### Package for distribution

```bash
npm run package
```

### Create installer

```bash
npm run make
```

## Technologies Used

- **Electron**: Cross-platform desktop app framework
- **TypeScript**: Type-safe JavaScript
- **Vite**: Fast build tool and dev server
- **CSS**: Modern gradient UI with animations

## Development

The app consists of:

- `src/main.ts`: Main process (tray, network monitoring)
- `src/renderer.ts`: Renderer process (UI updates)
- `src/preload.ts`: Secure IPC bridge
- `index.html`: UI structure
- `src/index.css`: Modern styling

## License

MIT
