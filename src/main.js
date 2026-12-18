"use strict";

const config = require("./config");
const pkg = require("../package.json");
const { Animator } = require("./anim");
const { box } = require("./box");
const { parseArgs, helpText, UsageError } = require("./cli");
const { runLinks } = require("./links");
const { runLive } = require("./live");
const { showLogo } = require("./logo");
const { resolveLook, themeNames, allMoodNames } = require("./look");
const { createScene } = require("./scenes");
const { Sky } = require("./sky");
const { Sound } = require("./sound");
const { systemInfo } = require("./sys");
const { Region, dim, setColorLevel } = require("./term");
const { typeLine, showTransmission } = require("./text");
const { openLiveWindow } = require("./window");

const INDENT = "  ";
const isTruthy = (v) => v !== undefined && v !== "" && v !== "0" && v.toLowerCase() !== "false";

async function showScene(ctx) {
  const width = Math.min(60, ctx.cols - INDENT.length - 2);
  const scene = createScene(ctx.look.scene, width, { sky: ctx.sky });
  for (let i = 0; i < 6; i++) scene.step({ allowFlash: false }); // spread particles out first
  scene.takeEvents();

  const frame = () => [...scene.lines(), "", scene.statusLine()].map((l) => (l ? INDENT + l : l));
  const region = ctx.region();
  if (ctx.anim.active) {
    await ctx.anim.frames(24, 55, () => {
      region.render(frame());
      scene.step();
      if (scene.takeEvents().includes("lightning")) ctx.sound.play("thunder");
    });
  }
  scene.flash = 0;
  region.final(frame());
}

async function showInfo(ctx) {
  const sys = await ctx.sys; // started at launch, so fastfetch runs during the animation
  const rows = config.info(sys).filter(([, v]) => v !== null && v !== undefined && v !== "");
  const lines = box(rows, { stops: ctx.look.gradient, maxWidth: ctx.cols - INDENT.length - 1 }).map((l) => INDENT + l);
  const region = ctx.region();
  if (ctx.anim.active) {
    for (let i = 1; i <= lines.length && ctx.anim.active; i++) {
      region.render(lines.slice(0, i));
      await ctx.anim.sleep(32);
    }
  }
  region.final(lines);
}

async function run(argv) {
  const out = process.stdout;
  out.on("error", (err) => {
    if (err.code === "EPIPE") process.exit(0); // e.g. `akki | head`
    throw err;
  });

  let opts;
  try {
    opts = parseArgs(argv, { moods: allMoodNames(config), themes: themeNames() });
  } catch (err) {
    if (!(err instanceof UsageError)) throw err;
    process.stderr.write(`akki: ${err.message}\nRun 'akki --help' for usage.\n`);
    process.exitCode = 2;
    return;
  }

  if (!opts.color) setColorLevel(0);

  const theme = opts.theme || config.theme || "storm";
  const sky = new Sky(opts.sun || config.sun || "auto");
  const look = resolveLook(config, theme, sky.phase);

  if (opts.mood && !look.moods[opts.mood]) {
    const owner = themeNames().find((t) => resolveLook(config, t, sky.phase).moods[opts.mood]);
    process.stderr.write(`akki: mood '${opts.mood}' belongs to the ${owner} theme. Try: akki --theme ${owner} --mood ${opts.mood}\n`);
    process.exitCode = 2;
    return;
  }

  if (opts.help) {
    const moods = Object.keys(look.moods);
    return void out.write(helpText(config, pkg.version, { gradient: look.gradient, themes: themeNames(), moods }));
  }
  if (opts.version) return void out.write(pkg.version + "\n");

  if (opts.command === "links") {
    process.exitCode = await runLinks(opts.commandArgs, config, look.gradient);
    return;
  }

  const soundOn = opts.sound ?? Boolean(config.sound && config.sound.enabled);
  const sound = new Sound({ enabled: soundOn, volume: (config.sound && config.sound.volume) || 0.6 });

  // flags a new window / live view should keep
  const passThrough = [
    ...(opts.mood ? ["--mood", opts.mood] : []),
    ...(opts.speed !== 1 ? ["--speed", String(opts.speed)] : []),
    ...(opts.color ? [] : ["--no-color"]),
    ...(opts.theme ? ["--theme", opts.theme] : []),
    ...(opts.sun ? ["--sun", opts.sun] : []),
    ...(opts.sound === null ? [] : [opts.sound ? "--sound" : "--no-sound"]),
  ];

  if (opts.window) {
    try {
      const where = await openLiveWindow(passThrough);
      out.write(`akki is running in a new ${where} window. Press q there to quit.\n`);
    } catch (err) {
      process.stderr.write(`akki: couldn't open a new window (${err.message})\nTry 'akki --live' in this terminal instead.\n`);
      process.exitCode = 1;
    }
    return;
  }

  if (opts.live) {
    if (!out.isTTY || !process.stdin.isTTY) {
      process.stderr.write("akki: --live needs an interactive terminal\n");
      process.exitCode = 2;
      return;
    }
    await runLive(config, {
      mood: opts.mood,
      speed: opts.speed * (config.animation.speed || 1),
      fit: opts.fit,
      theme,
      sky,
      sound,
    });
    return;
  }

  const animate =
    opts.animate &&
    config.animation.enabled !== false &&
    Boolean(out.isTTY) &&
    !isTruthy(process.env.CI) &&
    !isTruthy(process.env.AKKI_NO_ANIM) &&
    (out.rows || 24) >= 12;

  const anim = new Animator({ enabled: animate, speed: opts.speed * (config.animation.speed || 1) });
  const ctx = {
    anim,
    look,
    sky,
    sound,
    cols: out.columns || 80,
    mood: opts.mood,
    region: () => new Region(out, animate),
    sys: systemInfo({ useFastfetch: config.fastfetch !== false }),
  };
  const s = config.sections;
  const gap = () => out.write("\n");

  anim.start();
  try {
    gap();
    if (s.logo) { await showLogo(ctx, config); gap(); }
    if (s.tagline && config.tagline) { await typeLine(ctx, config.tagline, dim); gap(); }
    if (s.weather && ctx.cols >= 36) { await showScene(ctx); gap(); }
    if (s.transmission) { await showTransmission(ctx); gap(); }
    if (s.info) { await showInfo(ctx); gap(); }
  } finally {
    anim.stop();
  }
}

module.exports = { run };
