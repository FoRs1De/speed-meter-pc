const toIco = require("to-ico");
const fs = require("fs");
const path = require("path");

const iconsDir = path.join(__dirname, "../build/icons");

async function createIco() {
  console.log("🪟 Creating Windows .ico file...");

  const input = [
    fs.readFileSync(path.join(iconsDir, "icon-16x16.png")),
    fs.readFileSync(path.join(iconsDir, "icon-32x32.png")),
    fs.readFileSync(path.join(iconsDir, "icon-48x48.png")),
    fs.readFileSync(path.join(iconsDir, "icon-64x64.png")),
    fs.readFileSync(path.join(iconsDir, "icon-128x128.png")),
    fs.readFileSync(path.join(iconsDir, "icon-256x256.png")),
  ];

  const output = await toIco(input);
  fs.writeFileSync(path.join(iconsDir, "icon.ico"), output);
  console.log("✅ Windows .ico file created successfully!");
}

createIco().catch(console.error);
