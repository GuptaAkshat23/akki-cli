"use strict";

// `akki --window`: opens a new terminal window running `akki --live`.

const { execFile, spawn } = require("child_process");
const path = require("path");

const BIN = path.join(__dirname, "..", "bin", "akki.js");

const shQuote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
const appleQuote = (s) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

// Starts `cmd args` detached; resolves true if it launched, false if not found.
function tryLaunch(cmd, args) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    } catch {
      return resolve(false);
    }
    child.once("error", () => resolve(false));
    child.once("spawn", () => {
      child.unref();
      resolve(true);
    });
  });
}

function openMac(command) {
  const iterm = process.env.TERM_PROGRAM === "iTerm.app";
  const script = iterm
    ? `tell application "iTerm"
         activate
         set w to (create window with default profile)
         tell current session of w to write text "${appleQuote(command)}"
       end tell`
    : `tell application "Terminal"
         activate
         do script "${appleQuote(command)}"
       end tell`;
  return new Promise((resolve, reject) => {
    execFile("osascript", ["-e", script], (err, _stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message).trim()));
      else resolve(iterm ? "iTerm2" : "Terminal");
    });
  });
}

async function openLinux(argv) {
  const candidates = [
    ["x-terminal-emulator", ["-e", ...argv]],
    ["gnome-terminal", ["--", ...argv]],
    ["konsole", ["-e", ...argv]],
    ["kitty", argv],
    ["alacritty", ["-e", ...argv]],
    ["wezterm", ["start", "--", ...argv]],
    ["xterm", ["-e", ...argv]],
  ];
  for (const [cmd, args] of candidates) if (await tryLaunch(cmd, args)) return cmd;
  throw new Error("no supported terminal emulator found");
}

async function openWindows(argv) {
  if (process.env.WT_SESSION && (await tryLaunch("wt", ["-w", "new", ...argv]))) return "Windows Terminal";
  if (await tryLaunch("cmd.exe", ["/c", "start", "akki", ...argv])) return "console";
  throw new Error("couldn't start a new console window");
}

// extraArgs: flags to pass through, e.g. ["--mood", "storm"]
async function openLiveWindow(extraArgs = []) {
  const argv = [process.execPath, BIN, "--live", "--fit", ...extraArgs];
  switch (process.platform) {
    case "darwin":
      return openMac(argv.map(shQuote).join(" ") + "; exit");
    case "win32":
      return openWindows(argv);
    default:
      return openLinux(argv);
  }
}

module.exports = { openLiveWindow };
