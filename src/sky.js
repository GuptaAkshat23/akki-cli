"use strict";

// Time of day + the hanging light bulb.
//
// "auto" follows your clock: night → dawn → day → dusk.
// Clicking the bulb (or pressing b in live mode) switches the sun on/off
// manually; pressing a goes back to auto.

const { mix, paintRuns } = require("./term");

const PHASES = ["night", "dawn", "day", "dusk"];

function phaseAt(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 5 && h < 7) return "dawn";
  if (h >= 7 && h < 17.5) return "day";
  if (h >= 17.5 && h < 20.5) return "dusk";
  return "night";
}

class Sky {
  constructor(mode = "auto", clock = () => new Date()) {
    this.mode = ["on", "off", "auto"].includes(mode) ? mode : "auto";
    this.clock = clock;
  }

  get phase() {
    if (this.mode === "on") return "day";
    if (this.mode === "off") return "night";
    return phaseAt(this.clock());
  }

  get sunOn() {
    return this.phase !== "night";
  }

  toggle() {
    this.mode = this.sunOn ? "off" : "on";
  }

  auto() {
    this.mode = "auto";
  }

  get label() {
    return this.mode === "auto" ? `auto · ${this.phase}` : this.sunOn ? "sun on" : "sun off";
  }
}

// How each phase colors the whole UI. Everything stays on a dark background;
// night goes cool and dim, dawn/dusk go warm, day is full brightness.
const TINTS = {
  night: { toward: [70, 80, 170], amount: 0.3, dim: 0.82 },
  dawn: { toward: [255, 150, 100], amount: 0.18, dim: 1 },
  day: { toward: [255, 255, 255], amount: 0.06, dim: 1 },
  dusk: { toward: [255, 110, 90], amount: 0.22, dim: 0.95 },
};

function tint(rgb, phase) {
  const t = TINTS[phase] || TINTS.day;
  return mix(rgb, t.toward, t.amount).map((v) => Math.round(v * t.dim));
}
const tintStops = (stops, phase) => stops.map((c) => tint(c, phase));

// ───────────── the bulb ─────────────

const BULB_WIDTH = 11;
const BULB = [
  "     │     ",
  "     │     ",
  "    ▐█▌    ",
  "   ╭───╮   ",
  " ─ │ ~ │ ─ ",
  "   ╰╮ ╭╯   ",
  "  ╱ ╰─╯ ╲  ",
];
const RAYS = new Set(["─@4", "╲@6", "╱@6"]); // ray characters (char@row) only drawn when lit
const BULB_HEIGHT = BULB.length + 1; // + label row

const BULB_COLORS = {
  cord: [90, 94, 110],
  socket: [120, 124, 140],
  glassOff: [80, 86, 104],
  filamentOff: [70, 70, 84],
  glassOn: [255, 214, 120],
  filamentOn: [255, 250, 225],
  rays: [255, 200, 90],
  label: [100, 106, 126],
};

// Returns BULB_HEIGHT painted lines, each exactly BULB_WIDTH wide.
function bulbLines(sky, t = 0) {
  const on = sky.sunOn;
  const pulse = on ? 0.85 + 0.15 * Math.sin(t / 300) : 1; // soft glow while lit
  const lines = BULB.map((row, y) => {
    const chars = [...row];
    const colors = chars.map((ch, x) => {
      if (ch === " ") return null;
      if (RAYS.has(`${ch}@${y}`) && (x < 3 || x > 7)) {
        if (!on) {
          chars[x] = " ";
          return null;
        }
        return mix([14, 15, 22], BULB_COLORS.rays, pulse);
      }
      if (y < 2) return BULB_COLORS.cord;
      if (y === 2) return BULB_COLORS.socket;
      if (ch === "~") return on ? BULB_COLORS.filamentOn : BULB_COLORS.filamentOff;
      return on ? mix([14, 15, 22], BULB_COLORS.glassOn, pulse) : BULB_COLORS.glassOff;
    });
    return paintRuns(chars, colors);
  });
  const label = sky.mode === "auto" ? "auto" : sky.sunOn ? " on " : " off";
  const pad = Math.floor((BULB_WIDTH - label.length) / 2);
  const labelChars = [...(" ".repeat(pad) + label).padEnd(BULB_WIDTH)];
  lines.push(paintRuns(labelChars, labelChars.map((c) => (c === " " ? null : BULB_COLORS.label))));
  return lines;
}

module.exports = { PHASES, phaseAt, Sky, tint, tintStops, bulbLines, BULB_WIDTH, BULB_HEIGHT };
