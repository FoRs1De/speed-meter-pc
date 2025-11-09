import type { ForgeConfig } from "@electron-forge/shared-types";
import { MakerZIP } from "@electron-forge/maker-zip";
import { MakerDMG } from "@electron-forge/maker-dmg";
import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerRpm } from "@electron-forge/maker-rpm";
import { VitePlugin } from "@electron-forge/plugin-vite";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { FuseV1Options, FuseVersion } from "@electron/fuses";

const config: ForgeConfig = {
  packagerConfig: {
    asar: true,
    icon: "./build/icons/icon", // Electron автоматически выберет .ico или .icns
    name: "Network Speed Monitor",
    executableName: "NetworkSpeedMonitor",
  },
  rebuildConfig: {},
  makers: [
    // macOS: DMG installer (the standard macOS distribution format)
    new MakerDMG(
      {
        format: "ULFO", // Compressed format for smaller file size
        name: "Network Speed Monitor",
        icon: "./build/icons/icon.icns",
        background: "./build/icons/icon.png",
      },
      ["darwin"]
    ),
    // Windows: ZIP file (portable, no installer - works on macOS!)
    new MakerZIP({}, ["win32"]),
    // Uncomment for Windows installer (requires Wine/Mono on macOS):
    // new MakerSquirrel({}, ['win32']),
    // Linux packages
    new MakerDeb({}, ["linux"]),
    new MakerRpm({}, ["linux"]),
  ],
  plugins: [
    new VitePlugin({
      // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
      // If you are familiar with Vite configuration, it will look really familiar.
      build: [
        {
          // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
          entry: "src/main.ts",
          config: "vite.main.config.ts",
          target: "main",
        },
        {
          entry: "src/preload.ts",
          config: "vite.preload.config.ts",
          target: "preload",
        },
      ],
      renderer: [
        {
          name: "main_window",
          config: "vite.renderer.config.ts",
        },
      ],
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
