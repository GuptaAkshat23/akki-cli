"use strict";

// A cherry branch across the top, petals drifting down on a soft breeze,
// and petals slowly piling up on the ground.

const { mix } = require("../term");
const { Scene, HEIGHT } = require("./base");

const COLORS = {
  branch: [120, 82, 70],
  blossoms: [[255, 170, 205], [255, 125, 175], [255, 215, 230]],
  breeze: [120, 96, 118],
  ground: [56, 44, 58],
  pile: [255, 150, 190],
};
const PETAL_CHARS = ["*", "'", "`", "."];

class SakuraScene extends Scene {
  constructor(width, opts) {
    super(width, opts);
    // branch grows in from the left, about 40% of the width
    const len = Math.max(10, Math.round(width * 0.42));
    const twig = "~-.__.-~-._.-~";
    // row 0: the twig with blossoms on it, row 1: blossoms hanging below
    this.branch = Array.from({ length: len }, (_, x) => ({
      twig: twig[x % twig.length],
      top: this.rng() < 0.22 ? this.randInt(0, 2) : -1,
      below: x > 1 && x < len - 2 && this.rng() < 0.3 ? { ch: this.rng() < 0.6 ? "@" : "*", c: this.randInt(0, 2) } : null,
    }));
    this.petals = Array.from({ length: Math.max(6, Math.round(width * 0.2)) }, () => this.newPetal(true));
    this.pile = new Map(); // x -> petals landed (fades over time)
    this.breeze = { x: width, row: 3 };
    this.randomizeStatus();
  }

  randomizeStatus() {
    this.statusText = `桜 petals falling  ·  breeze ${this.randInt(4, 12)} km/h  ·  bloom ${this.randInt(80, 99)}%`;
  }

  newPetal(anywhere) {
    return {
      x: anywhere ? this.rng() * this.w : this.rng() * this.w * 0.6 + this.w * 0.1,
      y: anywhere ? this.rng() * (HEIGHT - 1) : this.rng() * 1.5,
      vy: 0.18 + this.rng() * 0.22,
      sway: this.rng() * Math.PI * 2,
      ch: PETAL_CHARS[this.randInt(0, PETAL_CHARS.length - 1)],
      color: COLORS.blossoms[this.randInt(0, 2)],
    };
  }

  step() {
    super.step();
    for (const p of this.petals) {
      p.y += p.vy;
      p.x += -0.25 + Math.sin(this.tick * 0.18 + p.sway) * 0.45; // drift + sway
      if (p.y >= HEIGHT - 1 || p.x < -1) {
        const lx = Math.round(p.x);
        if (lx >= 0 && lx < this.w) this.pile.set(lx, Math.min(40, (this.pile.get(lx) || 0) + 20));
        Object.assign(p, this.newPetal(false));
      }
    }
    for (const [x, life] of this.pile) {
      if (life <= 1) this.pile.delete(x);
      else this.pile.set(x, life - 1);
    }
    this.breeze.x -= 1.5;
    if (this.breeze.x < -8) this.breeze = { x: this.w + this.randInt(10, 40), row: this.randInt(2, 4) };
  }

  paint(g) {
    this.drawCelestial(g);

    for (let k = 0; k < 5; k++) g.put(this.breeze.row, Math.round(this.breeze.x) + k, "~", COLORS.breeze);

    this.branch.forEach((b, x) => {
      if (b.top >= 0) g.put(0, x, "@", COLORS.blossoms[b.top]);
      else g.put(0, x, b.twig, COLORS.branch);
      if (b.below) g.put(1, x, b.below.ch, COLORS.blossoms[b.below.c]);
    });

    for (const p of this.petals) g.put(Math.floor(p.y), Math.round(p.x), p.ch, p.color);

    const ground = HEIGHT - 1;
    for (let x = 0; x < this.w; x++) {
      const life = this.pile.get(x);
      if (life) g.put(ground, x, life > 20 ? "," : ".", mix(COLORS.ground, COLORS.pile, Math.min(1, life / 25)));
      else g.put(ground, x, "▁", COLORS.ground);
    }
  }
}

module.exports = { SakuraScene };
