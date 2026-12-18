"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { setColorLevel, displayWidth, stripAnsi } = require("../src/term");
const { box } = require("../src/box");
const { createScene, SCENES, HEIGHT } = require("../src/scenes");
const { Sky, phaseAt, bulbLines, BULB_WIDTH, BULB_HEIGHT } = require("../src/sky");
const { resolveLook, themeNames } = require("../src/look");
const themes = require("../src/themes");
const { logoLines } = require("../src/logo");
const { pickLines } = require("../src/text");
const config = require("../src/config");

const stops = themes.storm.gradient;

// deterministic random numbers for repeatable tests
const seeded = (seed = 42) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

test("box rows are all the same width (the old ANSI-splitting bug)", () => {
  setColorLevel(3);
  const lines = box([["User", "akki"], ["Mood", "嵐 storm"], ["Emoji", "🚀 ship"]], { stops });
  const widths = new Set(lines.map(displayWidth));
  assert.strictEqual(widths.size, 1, lines.map(stripAnsi).join("\n"));
  assert.ok(!stripAnsi(lines.join("")).includes("[1m"), "no leaked escape codes");
});

test("box respects maxWidth and sanitizes values", () => {
  setColorLevel(3);
  const lines = box([["Key", "a very long value ".repeat(10)], ["Evil", "x\x1b[31mred\nnext"]], { stops, maxWidth: 30 });
  for (const l of lines) assert.ok(displayWidth(l) <= 30, stripAnsi(l));
  assert.ok(stripAnsi(lines[2]).includes("xred next"));
});

test("every scene, in every sun state, keeps exact width and height", () => {
  setColorLevel(3);
  for (const name of Object.keys(SCENES)) {
    for (const mode of ["on", "off"]) {
      for (const width of [24, 37, 60]) {
        const scene = createScene(name, width, { rng: seeded(width), sky: new Sky(mode) });
        for (let i = 0; i < 80; i++) {
          const lines = scene.lines();
          assert.strictEqual(lines.length, HEIGHT, `${name}/${mode}/${width}`);
          lines.forEach((l, r) => assert.strictEqual(displayWidth(l), width, `${name}/${mode}/${width} row ${r} frame ${i}: ${stripAnsi(l)}`));
          assert.ok(displayWidth(scene.statusLine()) <= width);
          scene.step();
        }
      }
    }
  }
});

test("time of day phases and the bulb", () => {
  const at = (h, m = 0) => phaseAt(new Date(2026, 11, 19, h, m));
  assert.deepStrictEqual([at(3), at(5, 30), at(12), at(18), at(22)], ["night", "dawn", "day", "dusk", "night"]);

  const sky = new Sky("auto", () => new Date(2026, 11, 19, 3));
  assert.strictEqual(sky.phase, "night");
  sky.toggle();
  assert.strictEqual(sky.mode, "on");
  assert.strictEqual(sky.phase, "day");
  sky.toggle();
  assert.strictEqual(sky.sunOn, false);
  sky.auto();
  assert.strictEqual(sky.label, "auto · night");

  setColorLevel(3);
  for (const mode of ["on", "off", "auto"]) {
    const lines = bulbLines(new Sky(mode));
    assert.strictEqual(lines.length, BULB_HEIGHT);
    for (const l of lines) assert.strictEqual(displayWidth(l), BULB_WIDTH);
  }
});

test("looks combine theme + phase moods", () => {
  for (const name of themeNames()) {
    const look = resolveLook(config, name, "night");
    assert.ok(look.moods.anime && look.moods.code && look.moods.time);
    assert.ok(look.moods[themes[name].mood.name]);
    assert.strictEqual(look.gradient.length, themes[name].gradient.length);
  }
});

test("logo reveal frames never change the logo width", () => {
  setColorLevel(3);
  const full = logoLines(config.logo, stops).map(displayWidth);
  for (const upto of [0, 5, 13, 27, 100]) {
    logoLines(config.logo, stops, { upto }).forEach((l, i) => assert.ok(displayWidth(l) <= full[i] + 1));
  }
});

test("pickLines gives one line per mood, or three distinct from one mood", () => {
  assert.strictEqual(pickLines(config.moods, null, seeded()).length, Object.keys(config.moods).length);
  const three = pickLines(config.moods, "code", seeded());
  assert.strictEqual(three.length, 3);
  assert.strictEqual(new Set(three.map((p) => p.text)).size, 3);
});
