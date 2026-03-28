/**
 * Start Expo in LAN mode with a reachable URL on Android.
 * Without REACT_NATIVE_PACKAGER_HOSTNAME, some Windows setups show exp://127.0.0.1
 * in the QR code — the phone then cannot reach Metro and Expo Go may report
 * "Failed to download remote update".
 */
const { spawn } = require("child_process");
const os = require("os");

function getLanIpv4() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family !== "IPv4" && net.family !== 4) continue;
      if (net.internal) continue;
      const addr = net.address;
      if (
        addr.startsWith("192.168.") ||
        addr.startsWith("10.") ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(addr)
      ) {
        return addr;
      }
    }
  }
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if ((net.family === "IPv4" || net.family === 4) && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

const ip = getLanIpv4();
if (!ip) {
  console.error(
    "[tracker01] No LAN IPv4 found. Connect to Wi-Fi, or use USB + adb reverse (see README in chat)."
  );
  process.exit(1);
}

process.env.REACT_NATIVE_PACKAGER_HOSTNAME = ip;
console.log(`[tracker01] Packager host for Android: ${ip} (REACT_NATIVE_PACKAGER_HOSTNAME)\n`);

const args = ["expo", "start", "--lan", ...process.argv.slice(2)];
const child = spawn("npx", args, {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: process.env,
});

child.on("exit", (code) => process.exit(code ?? 1));
