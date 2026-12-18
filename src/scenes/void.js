"use strict";

// Deep space: a twinkling star field, a ringed planet drifting by and the
// odd shooting star.

const { mix } = require("../term");
const { Scene, HEIGHT } = require("./base");

const PLANET = ["  .--.  ", "-(    )-", "  `--'  "];
const COLORS = {
  planet: [170, 120, 255],
  ring: [110, 130, 220],
  starDim: [40, 40, 70],
  starTints: [[220, 225, 255], [170, 150, 255], [150, 210, 255]],
  shootHead: [255, 255, 255],
  shootTail: [120, 130, 200],
};

class VoidScene extends Scene {
  constructor(width, opts) {
    super(width, opts);
    this.field = Array.from({ length: Math.round(width * HEIGHT * 0.07) }, () => ({
      x: this.randInt(0, width - 1),
      y: this.randInt(0, HEIGHT - 1),
      ch: ["." , ".", "+", "*"][this.randInt(0, 3)],
      tint: this.randInt(0, 2),
      phase: this.rng() * Math.PI * 2,
      speed: 0.1 + this.rng() * 0.3,
    }));
    this.planetX = this.rng() * width;
    this.shooting = null;
    this.randomizeStatus();
  }

  randomizeStatus() {
    this.statusText = `虚空 ${this.randInt(2, 4)} K  ·  stars ${this.randInt(3000, 9999).toLocaleString("en")}  ·  signal lost`;
  }

  step() {
    super.step();
    this.planetX -= 0.12;
    if (this.planetX < -PLANET[0].length) this.planetX = this.w;
    if (this.shooting) {
      this.shooting.x += 2;
      this.shooting.y += 0.5;
      if (this.shooting.x > this.w + 6 || this.shooting.y >= HEIGHT) this.shooting = null;
    } else if (this.rng() < 0.04) {
      this.shooting = { x: this.randInt(-4, Math.floor(this.w / 2)), y: this.randInt(0, 2) };
    }
  }

  paint(g) {
    const strength = this.sky.sunOn ? 0.7 : 1; // the sun washes the stars out a little
    for (const s of this.field) {
      const k = ((Math.sin(this.tick * s.speed + s.phase) + 1) / 2) * strength;
      g.put(s.y, s.x, s.ch, mix(COLORS.starDim, COLORS.starTints[s.tint], k));
    }
    this.drawCelestial(g);

    const px = Math.round(this.planetX);
    PLANET.forEach((row, i) =>
      [...row].forEach((ch, j) => ch !== " " && g.put(3 + i, px + j, ch, ch === "-" ? COLORS.ring : COLORS.planet)),
    );

    if (this.shooting) {
      const { x, y } = this.shooting;
      const row = Math.floor(y);
      for (let k = 1; k <= 5; k++) g.put(row, Math.round(x) - k, "─", mix(COLORS.shootTail, [14, 15, 22], k / 6));
      g.put(row, Math.round(x), "*", COLORS.shootHead);
    }
  }
}

module.exports = { VoidScene };
