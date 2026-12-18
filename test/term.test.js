"use strict";

const test = require("node:test");
const assert = require("node:assert");
const t = require("../src/term");

test("displayWidth handles ascii, wide chars, emoji, combining marks and ANSI", () => {
  assert.strictEqual(t.displayWidth("abc"), 3);
  assert.strictEqual(t.displayWidth("夜"), 2);
  assert.strictEqual(t.displayWidth("覚醒 storm"), 10);
  assert.strictEqual(t.displayWidth("👍🏽"), 2);
  assert.strictEqual(t.displayWidth("e\u0301"), 1);
  assert.strictEqual(t.displayWidth("\x1b[1mbold\x1b[22m"), 4);
});

test("truncate never exceeds the limit and never splits wide chars", () => {
  assert.strictEqual(t.truncate("hello world", 8), "hello w…");
  assert.strictEqual(t.truncate("short", 10), "short");
  assert.strictEqual(t.truncate("夜夜夜", 4), "夜…");
  assert.ok(t.displayWidth(t.truncate("夜夜夜", 4)) <= 4);
  assert.strictEqual(t.truncate("abc", 0), "");
});

test("color detection respects NO_COLOR, FORCE_COLOR and TTY", () => {
  const tty = { isTTY: true };
  assert.strictEqual(t.detectColorLevel(tty, { NO_COLOR: "1", COLORTERM: "truecolor" }, "linux"), 0);
  assert.strictEqual(t.detectColorLevel({ isTTY: false }, {}, "linux"), 0);
  assert.strictEqual(t.detectColorLevel({ isTTY: false }, { FORCE_COLOR: "3" }, "linux"), 3);
  assert.strictEqual(t.detectColorLevel(tty, { COLORTERM: "truecolor" }, "linux"), 3);
  assert.strictEqual(t.detectColorLevel(tty, { TERM: "xterm-256color", TERM_PROGRAM: "Apple_Terminal" }, "darwin"), 2);
  assert.strictEqual(t.detectColorLevel(tty, { TERM: "dumb" }, "linux"), 0);
});

test("colorAt hits its endpoints and 256-color mapping stays in range", () => {
  const stops = [[0, 0, 0], [255, 255, 255]];
  assert.deepStrictEqual(t.colorAt(stops, 0), [0, 0, 0]);
  assert.deepStrictEqual(t.colorAt(stops, 1), [255, 255, 255]);
  for (const c of [[255, 94, 98], [72, 198, 239], [128, 128, 128], [0, 0, 0]]) {
    const n = t.to256(c);
    assert.ok(n >= 16 && n <= 255, `${c} -> ${n}`);
  }
});

test("painted text keeps the same visible width at every color level", () => {
  for (const lvl of [0, 1, 2, 3]) {
    t.setColorLevel(lvl);
    assert.strictEqual(t.displayWidth(t.gradientText("── 夜の通信 ──", [[255, 0, 0], [0, 0, 255]])), 14);
  }
  t.setColorLevel(0);
  assert.strictEqual(t.paint([255, 0, 0], "x"), "x");
});
