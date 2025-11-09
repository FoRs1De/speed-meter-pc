const sharp = require("sharp");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const iconsDir = path.join(__dirname, "../build/icons");
const svgPath = path.join(iconsDir, "icon.svg");
const pngPath = path.join(iconsDir, "icon.png");

async function generateIcons() {
  console.log("🎨 Generating icons...");

  // 1. Convert SVG to PNG (1024x1024)
  console.log("📐 Converting SVG to PNG (1024x1024)...");
  await sharp(svgPath).resize(1024, 1024).png().toFile(pngPath);
  console.log("✅ PNG created:", pngPath);

  // 2. Generate PNG icons for different sizes
  const sizes = [16, 32, 48, 64, 128, 256, 512, 1024];
  for (const size of sizes) {
    const output = path.join(iconsDir, `icon-${size}x${size}.png`);
    await sharp(svgPath).resize(size, size).png().toFile(output);
    console.log(`✅ Generated ${size}x${size} icon`);
  }

  // 3. Generate .ico for Windows (requires multiple sizes)
  console.log("\n🪟 Generating Windows .ico file...");
  try {
    // Using electron-icon-builder
    const iconBuilder = require("electron-icon-builder");
    await iconBuilder({
      input: pngPath,
      output: iconsDir,
      flatten: false,
    });
    console.log("✅ Windows .ico created");
  } catch (error) {
    console.log("⚠️  Error creating .ico:", error.message);
    console.log(
      "💡 You can use an online converter like https://convertio.co/png-ico/"
    );
  }

  // 4. Generate .icns for macOS
  console.log("\n🍎 Generating macOS .icns file...");
  try {
    // Create iconset directory
    const iconsetDir = path.join(iconsDir, "icon.iconset");
    if (!fs.existsSync(iconsetDir)) {
      fs.mkdirSync(iconsetDir, { recursive: true });
    }

    // Required sizes for .icns
    const macSizes = [
      { size: 16, name: "icon_16x16.png" },
      { size: 32, name: "icon_16x16@2x.png" },
      { size: 32, name: "icon_32x32.png" },
      { size: 64, name: "icon_32x32@2x.png" },
      { size: 128, name: "icon_128x128.png" },
      { size: 256, name: "icon_128x128@2x.png" },
      { size: 256, name: "icon_256x256.png" },
      { size: 512, name: "icon_256x256@2x.png" },
      { size: 512, name: "icon_512x512.png" },
      { size: 1024, name: "icon_512x512@2x.png" },
    ];

    for (const { size, name } of macSizes) {
      await sharp(svgPath)
        .resize(size, size)
        .png()
        .toFile(path.join(iconsetDir, name));
    }

    // Convert iconset to icns using macOS iconutil
    execSync(
      `iconutil -c icns "${iconsetDir}" -o "${path.join(iconsDir, "icon.icns")}"`
    );
    console.log("✅ macOS .icns created");

    // Clean up iconset directory
    fs.rmSync(iconsetDir, { recursive: true, force: true });
  } catch (error) {
    console.log("⚠️  Error creating .icns:", error.message);
    console.log(
      "💡 You can use an online converter like https://cloudconvert.com/png-to-icns"
    );
  }

  console.log("\n✨ Icon generation complete!");
  console.log("\n📁 Generated files:");
  console.log("   - build/icons/icon.png (1024x1024)");
  console.log("   - build/icons/icon.icns (macOS)");
  console.log("   - build/icons/icon.ico (Windows)");
}

generateIcons().catch(console.error);

