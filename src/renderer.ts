import "./index.css";

// Declare the electronAPI on window
declare global {
  interface Window {
    electronAPI: {
      onSpeedUpdate: (
        callback: (data: {
          download: string;
          upload: string;
          downloadRaw: number;
          uploadRaw: number;
        }) => void
      ) => void;
    };
  }
}

const downloadSpeedEl = document.getElementById(
  "download-speed"
) as HTMLElement;
const uploadSpeedEl = document.getElementById("upload-speed") as HTMLElement;
const downloadChartEl = document.getElementById(
  "download-chart"
) as HTMLElement;
const uploadChartEl = document.getElementById("upload-chart") as HTMLElement;

// Store history for charts
const maxHistory = 30;
const downloadHistory: number[] = [];
const uploadHistory: number[] = [];

function updateChart(chartEl: HTMLElement, history: number[]) {
  const max = Math.max(...history, 1);
  const bars = history
    .map((value) => {
      const percentage = (value / max) * 100;
      return `<div class="bar" style="height: ${percentage}%"></div>`;
    })
    .join("");

  chartEl.innerHTML = bars;
}

// Listen for speed updates from main process
window.electronAPI.onSpeedUpdate((data) => {
  // Update speed display
  if (downloadSpeedEl) downloadSpeedEl.textContent = data.download;
  if (uploadSpeedEl) uploadSpeedEl.textContent = data.upload;

  // Update history
  downloadHistory.push(data.downloadRaw);
  uploadHistory.push(data.uploadRaw);

  // Keep only last N entries
  if (downloadHistory.length > maxHistory) downloadHistory.shift();
  if (uploadHistory.length > maxHistory) uploadHistory.shift();

  // Update charts
  updateChart(downloadChartEl, downloadHistory);
  updateChart(uploadChartEl, uploadHistory);
});

console.log("Network Speed Monitor started");
