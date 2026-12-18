"use strict";

// Falling columns of half-width katakana and digits (each one cell wide).

const { mix } = require("../term");
const { Scene, HEIGHT } = require("./base");

const GLYPHS = [..."ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789Z:=*+<>"];

class MatrixScene extends Scene {
  constructor(width, opts) {
    super(width, opts);
    this.cells = Array.from({ length: HEIGHT }, () => Array.from({ length: width }, () => this.glyph()));
    this.columns = Array.from({ length: width }, () => this.newDrop(true));
    this.randomizeStatus();
  }

  glyph() {
    return GLYPHS[Math.floor(this.rng() * GLYPHS.length)];
  }

  randomizeStatus() {
    this.statusText = `夢 signal ${(97 + this.rng() * 2.9).toFixed(1)}%  ·  trace: none`;
  }

  newDrop(anywhere) {
    return {
      y: anywhere ? this.rng() * HEIGHT * 2 - HEIGHT : -this.rng() * HEIGHT * 1.5,
      speed: 0.3 + this.rng() * 0.5,
      len: this.randInt(3, 7),
      active: this.rng() < 0.55,
    };
  }

  step() {
    super.step();
    for (let x = 0; x < this.w; x++) {
      const d = this.columns[x];
      d.y += d.speed;
      if (d.y - d.len > HEIGHT) this.columns[x] = this.newDrop(false);
    }
    // a few glyphs mutate every frame
    for (let i = 0; i < Math.ceil(this.w / 6); i++) {
      this.cells[this.randInt(0, HEIGHT - 1)][this.randInt(0, this.w - 1)] = this.glyph();
    }
  }

  paint(g) {
    const day = this.sky.sunOn;
    const headColor = day ? [230, 255, 230] : [190, 255, 200];
    const bright = day ? [40, 255, 110] : [0, 220, 90];
    const dark = day ? [10, 90, 40] : [0, 50, 22];
    for (let x = 0; x < this.w; x++) {
      const d = this.columns[x];
      if (!d.active) continue;
      const head = Math.floor(d.y);
      for (let k = 0; k < d.len; k++) {
        const y = head - k;
        if (y < 0 || y >= HEIGHT) continue;
        const color = k === 0 ? headColor : mix(bright, dark, k / d.len);
        g.put(y, x, this.cells[y][x], color);
      }
    }
  }
}

module.exports = { MatrixScene };
