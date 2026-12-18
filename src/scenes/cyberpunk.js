"use strict";

// Neon city: a skyline with flickering windows, neon rain, a blinking sign
// and the occasional flying car.

const { Scene, HEIGHT } = require("./base");

const NEON = [[255, 60, 200], [60, 230, 255], [255, 220, 90], [170, 90, 255]];
const COLORS = {
  building: [34, 26, 58],
  buildingEdge: [52, 38, 86],
  windowOff: [44, 34, 70],
  rainA: [120, 80, 210],
  rainB: [60, 180, 240],
  car: [255, 80, 180],
  carLight: [255, 240, 180],
  sign: [255, 60, 200],
  antenna: [90, 80, 120],
  beacon: [255, 70, 70],
};
const SIGN = "AKKI";

class CyberpunkScene extends Scene {
  constructor(width, opts) {
    super(width, opts);
    // skyline: heights (rows from the bottom) per column
    this.height = Array(width).fill(0);
    this.windows = new Map(); // "y,x" -> neon index or -1 (off)
    let x = 0;
    let tallest = { x: 0, h: 0, w: 0 };
    while (x < width) {
      const w = this.randInt(3, 7);
      const h = this.randInt(1, 4);
      for (let i = x; i < Math.min(width, x + w); i++) this.height[i] = h;
      if (h > tallest.h && w >= SIGN.length) tallest = { x, h, w };
      for (let i = x + 1; i < Math.min(width, x + w - 1); i += 2) {
        for (let r = 0; r < h; r++) this.windows.set(`${HEIGHT - 1 - r},${i}`, this.rng() < 0.45 ? this.randInt(0, 3) : -1);
      }
      x += w + (this.rng() < 0.5 ? 1 : 0);
    }
    this.tallest = tallest;
    this.antennaX = Math.min(width - 1, tallest.x + Math.floor(tallest.w / 2));
    this.drops = Array.from({ length: Math.round(width * 0.18) }, () => ({
      x: this.randInt(0, width - 1),
      y: this.randInt(0, HEIGHT - 1),
      b: this.rng() < 0.5,
    }));
    this.car = null;
    this.randomizeStatus();
  }

  randomizeStatus() {
    this.statusText = `電脳 neon grid ${this.randInt(90, 99)}%  ·  rain: acid  ·  uplink ${this.randInt(2, 9)} ms`;
  }

  step() {
    super.step();
    for (const d of this.drops) {
      d.y += 1;
      if (d.y >= HEIGHT || d.y >= HEIGHT - this.height[d.x]) {
        d.y = 0;
        d.x = this.randInt(0, this.w - 1);
      }
    }
    // windows flicker
    for (const [key, v] of this.windows) {
      if (this.rng() < 0.03) this.windows.set(key, v >= 0 ? -1 : this.randInt(0, 3));
    }
    if (this.car) {
      this.car.x += this.car.dir;
      if (this.car.x < -4 || this.car.x > this.w + 4) this.car = null;
    } else if (this.rng() < 0.03) {
      const dir = this.rng() < 0.5 ? 1 : -1;
      this.car = { x: dir > 0 ? -3 : this.w + 3, dir, row: this.randInt(0, 1) };
    }
  }

  paint(g) {
    this.drawCelestial(g);

    for (const d of this.drops) g.put(d.y, d.x, d.b ? "|" : "'", d.b ? COLORS.rainB : COLORS.rainA);

    if (this.car) {
      const body = this.car.dir > 0 ? "=o=>" : "<=o=";
      [...body].forEach((ch, i) => g.put(this.car.row, this.car.x + i, ch, ch === ">" || ch === "<" ? COLORS.carLight : COLORS.car));
    }

    for (let x = 0; x < this.w; x++) {
      for (let r = 0; r < this.height[x]; r++) {
        const y = HEIGHT - 1 - r;
        const win = this.windows.get(`${y},${x}`);
        if (win === undefined) g.put(y, x, "█", r === this.height[x] - 1 ? COLORS.buildingEdge : COLORS.building);
        else g.put(y, x, "█", win >= 0 ? NEON[win] : COLORS.windowOff);
      }
    }

    // antenna with a blinking beacon on the tallest building
    const top = HEIGHT - this.tallest.h;
    if (top - 1 >= 0) g.put(top - 1, this.antennaX, "|", COLORS.antenna);
    if (top - 2 >= 0 && this.tick % 10 < 5) g.put(top - 2, this.antennaX, "*", COLORS.beacon);

    // neon sign that flickers now and then
    if (this.tallest.h && this.tick % 37 !== 0 && this.tick % 37 !== 2) {
      const signX = this.tallest.x + Math.floor((this.tallest.w - SIGN.length) / 2);
      const y = HEIGHT - this.tallest.h;
      [...SIGN].forEach((ch, i) => g.put(y, signX + i, ch, COLORS.sign));
    }
  }
}

module.exports = { CyberpunkScene };
