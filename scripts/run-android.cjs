/* Preflight for `npm run android`: needs Android SDK + platform-tools (adb). */
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const isWin = process.platform === "win32";
const adbName = isWin ? "adb.exe" : "adb";

function resolveSdkHome() {
  let sdk =
    process.env.ANDROID_HOME ||
    process.env.ANDROID_SDK_ROOT ||
    "";
  if (sdk && fs.existsSync(sdk)) return path.resolve(sdk);
  const guess = path.join(
    process.env.LOCALAPPDATA || process.env.HOME || "",
    "Android",
    "Sdk"
  );
  if (fs.existsSync(guess)) return path.resolve(guess);
  return null;
}

function adbPath(sdkHome) {
  if (!sdkHome) return null;
  const p = path.join(sdkHome, "platform-tools", adbName);
  return fs.existsSync(p) ? p : null;
}

const sdkHome = resolveSdkHome();
const adb = adbPath(sdkHome);

if (!sdkHome || !adb) {
  console.error(`
[tracker01] Android SDK or adb not found.

${npmRunAndroidHelp()}
`);
  process.exit(1);
}

process.env.ANDROID_HOME = sdkHome;
process.env.ANDROID_SDK_ROOT = sdkHome;

const result = spawnSync(
  "npx",
  ["expo", "start", "--android"],
  { stdio: "inherit", shell: isWin, env: process.env }
);
process.exit(result.status ?? 1);

function npmRunAndroidHelp() {
  return `Option A — Full Android emulator / USB device (recommended)
  1. Install Android Studio: https://developer.android.com/studio
  2. Open Android Studio → More Actions → SDK Manager → install "Android SDK" + "Android SDK Platform-Tools"
  3. Windows: set user environment variable ANDROID_HOME to your SDK path, e.g.
     C:\\Users\\YOUR_NAME\\AppData\\Local\\Android\\Sdk
  4. Add to Path: %ANDROID_HOME%\\platform-tools
  5. Close and reopen the terminal, then: npm run android

Option B — Physical phone, no local SDK
  Run: npm start
  Install "Expo Go" from the Play Store, then scan the QR code (same Wi‑Fi or use tunnel in the dev menu).`;
}
