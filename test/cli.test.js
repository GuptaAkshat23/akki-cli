"use strict";

const test = require("node:test");
const assert = require("node:assert");
const { parseArgs, UsageError } = require("../src/cli");
const { formatUptime } = require("../src/sys");

const names = { moods: ["anime", "code", "storm", "time"], themes: ["storm", "sakura"] };
const moods = names;

test("parses flags and values", () => {
  assert.deepStrictEqual(parseArgs([], moods), {
    help: false, version: false, animate: true, color: true, mood: null, speed: 1,
    live: false, window: false, fit: false, theme: null, sun: null, sound: null, command: null, commandArgs: [],
  });
  const t = parseArgs(["--theme", "sakura", "--sun=off", "--sound"], moods);
  assert.strictEqual(t.theme, "sakura");
  assert.strictEqual(t.sun, "off");
  assert.strictEqual(t.sound, true);
  const links = parseArgs(["links", "github", "--weird"], moods);
  assert.strictEqual(links.command, "links");
  assert.deepStrictEqual(links.commandArgs, ["github", "--weird"]);
  const o = parseArgs(["-s", "--no-color", "--mood", "Storm", "--speed=2.5"], moods);
  assert.strictEqual(o.animate, false);
  assert.strictEqual(o.color, false);
  assert.strictEqual(o.mood, "storm");
  assert.strictEqual(o.speed, 2.5);
  assert.strictEqual(parseArgs(["-m", "anime"], moods).mood, "anime");
  assert.strictEqual(parseArgs(["--no-anim"], moods).animate, false);
  assert.strictEqual(parseArgs(["-l"], moods).live, true);
  assert.strictEqual(parseArgs(["--window"], moods).window, true);
});

test("rejects bad input with a UsageError", () => {
  for (const argv of [["--nope"], ["hello"], ["--mood"], ["--mood", "jazz"], ["--speed", "fast"], ["--speed", "0"], ["--help=yes"], ["-m", "-s"], ["--theme", "jazz"], ["--sun", "maybe"], ["github"]]) {
    assert.throws(() => parseArgs(argv, moods), UsageError, argv.join(" "));
  }
});

test("formats uptime", () => {
  assert.strictEqual(formatUptime(59), "0m");
  assert.strictEqual(formatUptime(3 * 3600 + 120), "3h 2m");
  assert.strictEqual(formatUptime(2 * 86400 + 60), "2d 0h 1m");
});

test("parses fastfetch JSON and tolerates missing modules", () => {
  const { parseFastfetch } = require("../src/sys");
  const ff = parseFastfetch([
    { type: "OS", result: { prettyName: "macOS Tahoe", name: "macOS", version: "26.2" } },
    { type: "Host", result: { name: "MacBook Air (13-inch, M5)" } },
    { type: "CPU", result: { cpu: "Apple M5", cores: { physical: 10, logical: 10 } } },
    { type: "GPU", result: [{ name: "Apple M5", coreCount: 10 }] },
    { type: "Memory", result: { total: 16 * 1024 ** 3, used: 8 * 1024 ** 3 } },
    { type: "Disk", result: [{ mountpoint: "/", bytes: { total: 512 * 1024 ** 3, free: 312 * 1024 ** 3 } }] },
    { type: "Battery", result: [{ capacity: 87.4, status: "Discharging" }] },
  ]);
  assert.strictEqual(ff.os, "macOS Tahoe 26.2");
  assert.strictEqual(ff.machine, "MacBook Air (13-inch, M5)");
  assert.strictEqual(ff.cpu, "Apple M5 (10 cores)");
  assert.strictEqual(ff.gpu, "Apple M5 (10 cores)");
  assert.strictEqual(ff.memory, "8.0 GiB / 16.0 GiB (50%)");
  assert.strictEqual(ff.disk, "200 GiB / 512 GiB (39%)");
  assert.strictEqual(ff.battery, "87% · Discharging");

  const partial = parseFastfetch([{ type: "Host", error: "no info" }, { type: "Battery", result: [] }]);
  assert.strictEqual(partial.machine, null);
  assert.strictEqual(partial.battery, null);
  assert.strictEqual(parseFastfetch("nope"), null);
});

test("synthesized sounds are valid WAV files", () => {
  const { wav, RATE } = require("../src/sound");
  const buf = wav(new Float32Array([0, 0.5, -0.5, 1]));
  assert.strictEqual(buf.toString("ascii", 0, 4), "RIFF");
  assert.strictEqual(buf.toString("ascii", 8, 12), "WAVE");
  assert.strictEqual(buf.readUInt32LE(24), RATE);
  assert.strictEqual(buf.length, 44 + 8);
});

test("links only accept web links", () => {
  const { isUrl } = require("../src/links");
  assert.ok(isUrl("https://akki-tells.vercel.app"));
  assert.ok(!isUrl("file:///etc/passwd"));
  assert.ok(!isUrl("javascript:alert(1)"));
});
