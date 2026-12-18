"use strict";

const os = require("os");
const fs = require("fs");
const path = require("path");
const { execFile, execFileSync } = require("child_process");

// Every lookup is wrapped so a weird system never crashes the command.
function safe(fn, fallback = "unknown") {
  try {
    const v = fn();
    return v === undefined || v === null || v === "" ? fallback : String(v);
  } catch {
    return fallback;
  }
}

function osName() {
  switch (process.platform) {
    case "darwin": {
      // os.release() is the Darwin kernel version (e.g. 25.0.0), not the macOS version.
      const v = safe(
        () => execFileSync("sw_vers", ["-productVersion"], { encoding: "utf8", timeout: 1000, stdio: ["ignore", "pipe", "ignore"] }).trim(),
        "",
      );
      return v ? `macOS ${v}` : `macOS (Darwin ${os.release()})`;
    }
    case "win32": {
      const build = Number(os.release().split(".")[2]) || 0;
      let name = safe(() => os.version(), "Windows");
      if (build >= 22000) name = name.replace("Windows 10", "Windows 11"); // registry still says 10 on 11
      return build ? `${name} (build ${build})` : name;
    }
    case "linux": {
      const pretty = safe(() => /^PRETTY_NAME="?([^"\n]*)"?/m.exec(fs.readFileSync("/etc/os-release", "utf8"))[1], "Linux");
      const wsl = /microsoft/i.test(os.release()) ? " (WSL)" : "";
      return pretty + wsl;
    }
    default:
      return `${os.type()} ${os.release()}`;
  }
}

function shellName() {
  const env = process.env;
  if (env.SHELL) return path.basename(env.SHELL);
  if (process.platform === "win32") return env.PSModulePath && !env.PROMPT ? "powershell" : path.win32.basename(env.ComSpec || "cmd.exe");
  return "unknown";
}

function terminalName() {
  const env = process.env;
  const names = { Apple_Terminal: "Terminal.app", vscode: "VS Code", "iTerm.app": "iTerm2" };
  if (env.TERM_PROGRAM) {
    const name = names[env.TERM_PROGRAM] || env.TERM_PROGRAM;
    return env.TERM_PROGRAM_VERSION ? `${name} ${env.TERM_PROGRAM_VERSION}` : name;
  }
  if (env.WT_SESSION) return "Windows Terminal";
  return env.TERM || "unknown";
}

function formatUptime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return [d && `${d}d`, (d || h) && `${h}h`, `${m}m`].filter(Boolean).join(" ");
}

// ───────────── fastfetch (optional) ─────────────
// If fastfetch is installed (`brew install fastfetch`), akki borrows its
// hardware detection. If it isn't, these fields stay null and their rows are hidden.

const FASTFETCH_ARGS = ["-c", "none", "-s", "OS:Host:CPU:GPU:Memory:Disk:Battery", "--format", "json"];
const GiB = 1024 ** 3;

const gib = (bytes) => {
  const v = bytes / GiB;
  return `${v >= 100 ? Math.round(v) : v.toFixed(1)} GiB`;
};
const usage = (used, total) =>
  Number.isFinite(used) && Number.isFinite(total) && total > 0
    ? `${gib(used)} / ${gib(total)} (${Math.round((used / total) * 100)}%)`
    : null;

function parseFastfetch(modules) {
  if (!Array.isArray(modules)) return null;
  const r = {};
  for (const m of modules) if (m && m.type && m.result != null) r[m.type] = m.result;
  const pick = (fn) => {
    try {
      const v = fn();
      return v === undefined || v === null || v === "" ? null : String(v);
    } catch {
      return null;
    }
  };

  return {
    os: pick(() => {
      const { prettyName, name, version } = r.OS;
      const base = prettyName || name;
      return version && !base.includes(version) ? `${base} ${version}` : base;
    }),
    machine: pick(() => r.Host.name || r.Host.family),
    cpu: pick(() => {
      const cores = r.CPU.cores && (r.CPU.cores.logical || r.CPU.cores.physical);
      return cores ? `${r.CPU.cpu} (${cores} cores)` : r.CPU.cpu;
    }),
    gpu: pick(() =>
      r.GPU.filter((g) => g && g.name)
        .map((g) => (g.coreCount ? `${g.name} (${g.coreCount} cores)` : g.name))
        .join(", "),
    ),
    memory: pick(() => usage(r.Memory.used, r.Memory.total)),
    disk: pick(() => {
      const d = r.Disk.find((x) => x.mountpoint === "/") || r.Disk[0];
      const used = d.bytes.used ?? d.bytes.total - d.bytes.free;
      return usage(used, d.bytes.total);
    }),
    battery: pick(() => {
      const b = r.Battery[0];
      if (!b || !Number.isFinite(b.capacity)) return null;
      return b.status ? `${Math.round(b.capacity)}% · ${b.status}` : `${Math.round(b.capacity)}%`;
    }),
  };
}

function fastfetchInfo(timeout = 3000) {
  return new Promise((resolve) => {
    execFile("fastfetch", FASTFETCH_ARGS, { timeout, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
      if (err) return resolve(null); // not installed, timed out, or failed
      try {
        resolve(parseFastfetch(JSON.parse(stdout)));
      } catch {
        resolve(null);
      }
    });
  });
}

const EMPTY_HARDWARE = { machine: null, cpu: null, gpu: null, memory: null, disk: null, battery: null };

function basicInfo() {
  return {
    user: safe(() => os.userInfo().username, process.env.USER || process.env.USERNAME || "unknown"),
    host: safe(() => os.hostname()),
    os: safe(osName),
    shell: safe(shellName),
    terminal: safe(terminalName),
    uptime: safe(() => formatUptime(os.uptime())),
  };
}

// Everything at once. useFastfetch=false skips the fastfetch call entirely.
async function systemInfo({ useFastfetch = true } = {}) {
  const base = basicInfo();
  const ff = useFastfetch ? await fastfetchInfo() : null;
  if (!ff) return { ...base, ...EMPTY_HARDWARE, fastfetch: false };
  return { ...base, ...EMPTY_HARDWARE, ...ff, os: ff.os || base.os, fastfetch: true };
}

module.exports = { systemInfo, basicInfo, fastfetchInfo, parseFastfetch, formatUptime };
