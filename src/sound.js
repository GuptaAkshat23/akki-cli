"use strict";

// Tiny sound engine. The sounds are synthesized into small WAV files on first
// use (no audio files shipped), then played with the OS's own player:
//   macOS: afplay · Linux: paplay / aplay / pw-play · Windows: PowerShell SoundPlayer
// If no player works, it falls back to the terminal bell.

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const RATE = 22050;
const CACHE = path.join(os.tmpdir(), "akki-sounds");

// small deterministic random generator so the sounds are always the same
function seeded(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

function thunder(volume) {
  const rnd = seeded(7);
  const n = Math.floor(RATE * 2.6);
  const out = new Float32Array(n);
  // a few rumbles rolling in at random moments
  const swells = Array.from({ length: 4 }, () => ({ at: 0.15 + rnd() * 1.2, width: 0.15 + rnd() * 0.35, gain: 0.4 + rnd() * 0.6 }));
  let brown = 0;
  let lp1 = 0;
  let lp2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const white = rnd() * 2 - 1;
    brown = (brown + white * 0.04) * 0.996;
    lp1 += (brown - lp1) * 0.06;
    lp2 += (lp1 - lp2) * 0.06;
    let env = 0.9 * Math.exp(-t / 1.1);
    for (const s of swells) env += s.gain * Math.exp(-(((t - s.at) / s.width) ** 2));
    const crack = t < 0.18 ? white * Math.exp(-t / 0.04) * 0.6 : 0;
    out[i] = lp2 * 14 * env + crack;
  }
  return normalize(out, volume);
}

function click(volume) {
  const rnd = seeded(3);
  const n = Math.floor(RATE * 0.07);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const snap = t < 0.006 ? (rnd() * 2 - 1) * (1 - t / 0.006) : 0;
    out[i] = snap * 0.7 + Math.sin(2 * Math.PI * 1400 * t) * Math.exp(-t / 0.012) * 0.6;
  }
  return normalize(out, volume);
}

function normalize(samples, volume) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const k = peak ? (0.9 * volume) / peak : 0;
  const fade = Math.floor(RATE * 0.004);
  for (let i = 0; i < samples.length; i++) {
    let v = samples[i] * k;
    if (i < fade) v *= i / fade; // avoid pops
    if (i > samples.length - fade) v *= (samples.length - i) / fade;
    samples[i] = v;
  }
  return samples;
}

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), i * 2));
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write("WAVE", 8);
  h.write("fmt ", 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

const SYNTHS = { thunder, click };

function soundFile(name, volume) {
  const file = path.join(CACHE, `${name}-v1-${Math.round(volume * 100)}.wav`);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(file, wav(SYNTHS[name](volume)));
  }
  return file;
}

function players(file) {
  switch (process.platform) {
    case "darwin":
      return [["afplay", [file]]];
    case "win32": {
      const ps = `(New-Object Media.SoundPlayer '${file.replace(/'/g, "''")}').PlaySync()`;
      return [["powershell.exe", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", ps]]];
    }
    default:
      return [["paplay", [file]], ["pw-play", [file]], ["aplay", ["-q", file]]];
  }
}

// Plays without blocking; the sound keeps playing even if akki exits.
function launch(candidates) {
  return new Promise((resolve) => {
    const next = (i) => {
      if (i >= candidates.length) return resolve(false);
      const [cmd, args] = candidates[i];
      let child;
      try {
        child = spawn(cmd, args, { detached: true, stdio: "ignore", windowsHide: true });
      } catch {
        return next(i + 1);
      }
      child.once("error", () => next(i + 1));
      child.once("spawn", () => {
        child.unref();
        resolve(true);
      });
    };
    next(0);
  });
}

class Sound {
  constructor({ enabled = false, volume = 0.6, stdout = process.stdout } = {}) {
    this.enabled = enabled;
    this.volume = Math.min(1, Math.max(0.05, volume));
    this.stdout = stdout;
    this.last = {};
  }

  async play(name, { minGap = 1500 } = {}) {
    if (!this.enabled || !SYNTHS[name]) return;
    const now = Date.now();
    if (now - (this.last[name] || 0) < minGap) return; // don't stack thunder
    this.last[name] = now;
    let ok = false;
    try {
      ok = await launch(players(soundFile(name, this.volume)));
    } catch {
      ok = false;
    }
    if (!ok && name === "thunder") this.stdout.write("\x07"); // terminal bell fallback
  }
}

module.exports = { Sound, soundFile, wav, RATE };
