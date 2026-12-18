"use strict";

// Shared pieces for every animated scene: a 7-row cell grid, sun / moon /
// stars that follow the Sky (time of day or the bulb), and the status line.

const { mix, paint, paintRuns, truncate } = require("../term");

const HEIGHT = 7;
const SKY_ROWS = 3;

const SUN = [" \\ | / ", "-- O --", " / | \\ "];
const MOON = [" .--. ", "(  (  ", " `--' "];

const CELESTIAL = {
  day: [255, 220, 110],
  dawn: [255, 170, 100],
  dusk: [255, 120, 90],
  moon: [210, 215, 240],
  starDim: [60, 64, 90],
  starBright: [220, 225, 255],
  status: [110, 118, 140],
};

class Scene {
  constructor(width, { rng = Math.random, sky = null } = {}) {
    this.w = width;
    this.rng = rng;
    this.sky = sky || { phase: "night", sunOn: false };
    this.tick = 0;
    this.flash = 0;
    this.events = [];
    this.stars = Array.from({ length: Math.round(width * 0.12) }, () => ({
      x: this.randInt(0, width - 1),
      y: this.randInt(0, SKY_ROWS - 1),
      ch: this.rng() < 0.75 ? "." : "+",
      phase: this.rng() * Math.PI * 2,
    }));
    this.bodyX = Math.max(0, width - 12); // where the sun / moon hangs
    this.statusText = "";
  }

  randInt(lo, hi) {
    return lo + Math.floor(this.rng() * (hi - lo + 1));
  }

  // subclasses override: advance one frame
  step() {
    this.tick++;
    if (this.flash > 0) this.flash--;
  }

  // subclasses override: draw layers into the grid
  paint() {}

  randomizeStatus() {}

  // events since the last call, e.g. ["lightning"] (used for sound)
  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  newGrid() {
    const chars = Array.from({ length: HEIGHT }, () => Array(this.w).fill(" "));
    const colors = Array.from({ length: HEIGHT }, () => Array(this.w).fill(null));
    const put = (row, col, ch, color) => {
      if (row >= 0 && row < HEIGHT && col >= 0 && col < this.w) {
        chars[row][col] = ch;
        colors[row][col] = color;
      }
    };
    const isEmpty = (row, col) => row >= 0 && row < HEIGHT && col >= 0 && col < this.w && chars[row][col] === " ";
    return { chars, colors, put, isEmpty };
  }

  drawStars(g, { rows = SKY_ROWS, strength = 1 } = {}) {
    for (const s of this.stars) {
      if (s.y >= rows) continue;
      const k = ((Math.sin(this.tick * 0.25 + s.phase) + 1) / 2) * strength;
      g.put(s.y, s.x, s.ch, mix(CELESTIAL.starDim, CELESTIAL.starBright, k));
    }
  }

  // Sun when it's on (lower and warmer at dawn/dusk), moon + stars when off.
  drawCelestial(g) {
    const phase = this.sky.phase;
    if (!this.sky.sunOn) {
      this.drawStars(g);
      MOON.forEach((row, y) => [...row].forEach((ch, i) => ch !== " " && g.put(y, this.bodyX + i, ch, CELESTIAL.moon)));
      return;
    }
    const color = CELESTIAL[phase] || CELESTIAL.day;
    const rays = this.tick % 8 < 4; // rays shimmer
    const rows = phase === "day" ? SUN : SUN.slice(0, 2); // low sun peeks over the horizon
    const top = phase === "day" ? 0 : 1;
    rows.forEach((row, y) =>
      [...row].forEach((ch, i) => {
        if (ch === " ") return;
        const ray = ch !== "O";
        if (ray && !rays && (ch === "\\" || ch === "/")) return;
        g.put(top + y, this.bodyX + i, ch, ray ? mix(color, [14, 15, 22], 0.25) : color);
      }),
    );
  }

  lines() {
    const g = this.newGrid();
    this.paint(g);
    return g.chars.map((row, i) => paintRuns(row, g.colors[i]));
  }

  statusLine() {
    return paint(CELESTIAL.status, truncate(`${this.statusText}  ·  ${this.sky.phase}`, this.w));
  }
}

module.exports = { Scene, HEIGHT, SKY_ROWS };
