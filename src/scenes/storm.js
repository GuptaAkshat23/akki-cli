"use strict";

// Drifting clouds, wind-blown rain, gusts, ground splashes and lightning.

const { mix } = require("../term");
const { Scene, HEIGHT, SKY_ROWS } = require("./base");

const RAIN_ROWS = 3;

const CLOUDS = [
  ["    .--.     ", " .-(    ).   ", "(___.__)__)  "],
  ["      _  _       ", "   .-( `  )-.   ", "  (___________)  "],
  ["   .-~~-.      ", " .(      ).    ", "(__________)   "],
  ["  .--.  ", "(    ). ", "(___)__)"],
];
const GAP = "    ";

const COLORS = {
  cloudTopNight: [96, 104, 130],
  cloudBottomNight: [60, 68, 90],
  cloudTopDay: [170, 178, 200],
  cloudBottomDay: [110, 118, 140],
  flash: [236, 238, 255],
  rainLight: [70, 140, 190],
  rainHeavy: [130, 205, 240],
  wind: [150, 158, 178],
  ground: [48, 54, 68],
  splash: [150, 215, 245],
  bolt: [255, 244, 170],
};

const BOLT = [[0, 2, "/"], [1, 1, "/"], [1, 2, "_"], [2, 2, "/"]];

function buildSky() {
  const rows = Array(SKY_ROWS).fill("");
  for (const cloud of CLOUDS) {
    const w = Math.max(...cloud.map((r) => r.length));
    cloud.forEach((r, i) => (rows[i] += r.padEnd(w) + GAP));
  }
  return rows;
}

class StormScene extends Scene {
  constructor(width, opts) {
    super(width, opts);
    this.clouds = buildSky();
    this.cloudLen = this.clouds[0].length;
    this.offset = this.randInt(0, this.cloudLen - 1);
    this.boltX = 0;
    this.splashes = new Map();
    this.drops = Array.from({ length: Math.max(4, Math.round(width * 0.22)) }, () => ({
      x: this.randInt(0, width + RAIN_ROWS),
      y: this.randInt(0, RAIN_ROWS - 1),
      heavy: this.rng() < 0.5,
    }));
    this.streaks = Array.from({ length: 3 }, () => this.newStreak(true));
    this.randomizeStatus();
  }

  randomizeStatus() {
    this.statusText = `嵐 wind ${this.randInt(32, 58)} km/h ↙  ·  cloud cover ${this.randInt(91, 99)}%`;
  }

  newStreak(anywhere) {
    return {
      row: this.randInt(0, RAIN_ROWS - 1),
      x: anywhere ? this.randInt(0, this.w) : this.w + this.randInt(0, Math.floor(this.w / 2)),
      len: this.randInt(3, 6),
      ch: this.rng() < 0.5 ? "─" : "~",
    };
  }

  step({ allowFlash = true } = {}) {
    super.step();
    if (this.tick % 2 === 0) this.offset = (this.offset + 1) % this.cloudLen;

    for (const [x, life] of this.splashes) {
      if (life <= 1) this.splashes.delete(x);
      else this.splashes.set(x, life - 1);
    }
    for (const d of this.drops) {
      d.x -= 1;
      d.y += 1;
      if (d.y >= RAIN_ROWS) {
        if (d.x >= 0 && d.x < this.w) this.splashes.set(d.x, 2);
        d.y = 0;
        d.x = this.randInt(0, this.w + RAIN_ROWS);
      }
    }
    this.streaks = this.streaks.map((s) => {
      s.x -= 2;
      return s.x + s.len < 0 ? this.newStreak(false) : s;
    });

    if (this.flash === 0 && allowFlash && (this.tick % 13 === 9 || this.rng() < 0.02)) {
      this.flash = 2;
      this.boltX = this.randInt(1, Math.max(1, this.w - 4));
      this.events.push("lightning");
    }
  }

  paint(g) {
    const flashing = this.flash > 0;
    const day = this.sky.sunOn;
    this.drawCelestial(g);

    const top = day ? COLORS.cloudTopDay : COLORS.cloudTopNight;
    const bottom = day ? COLORS.cloudBottomDay : COLORS.cloudBottomNight;
    for (let r = 0; r < SKY_ROWS; r++) {
      const color = flashing ? COLORS.flash : mix(top, bottom, r / (SKY_ROWS - 1));
      for (let x = 0; x < this.w; x++) {
        const ch = this.clouds[r][(x + this.offset) % this.cloudLen];
        if (ch !== " ") g.put(r, x, ch, color);
      }
    }

    for (const d of this.drops) {
      const color = flashing ? COLORS.flash : d.heavy ? COLORS.rainHeavy : COLORS.rainLight;
      g.put(SKY_ROWS + d.y, d.x, d.heavy ? "/" : ",", color);
    }
    for (const s of this.streaks) {
      for (let k = 0; k < s.len; k++) g.put(SKY_ROWS + s.row, s.x + k, s.ch, COLORS.wind);
    }
    if (flashing) for (const [row, dx, ch] of BOLT) g.put(SKY_ROWS + row, this.boltX + dx, ch, COLORS.bolt);

    const ground = HEIGHT - 1;
    for (let x = 0; x < this.w; x++) {
      const life = this.splashes.get(x);
      if (life) g.put(ground, x, life === 2 ? "o" : ".", COLORS.splash);
      else g.put(ground, x, "▁", flashing ? COLORS.cloudBottomNight : COLORS.ground);
    }
  }
}

module.exports = { StormScene };
