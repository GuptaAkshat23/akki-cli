"use strict";

// `akki --live`: an endless fullscreen version of akki (like htop/btop).
// Runs on the terminal's alternate screen, so quitting gives you back your
// terminal exactly as it was.
//
// mouse: click the hanging bulb to switch the sun on/off
// keys:  b sun on/off · a auto (follow the clock) · t next theme · s sound
//        space next transmission · p pause · + / - speed · r refresh · q quit

const os = require("os");
const { box } = require("./box");
const { logoLines } = require("./logo");
const { resolveLook, themeNames } = require("./look");
const { createScene } = require("./scenes");
const { Sky, bulbLines, BULB_WIDTH, BULB_HEIGHT } = require("./sky");
const { Sound } = require("./sound");
const { basicInfo, fastfetchInfo, formatUptime } = require("./sys");
const { bold, clamp, dim, displayWidth, gradientText, graphemes, padEnd, paint, truncate } = require("./term");
const { pickLines, prepareTransmission, transmissionLines, transmissionTitle, DECODE_FRAMES, CURSOR_COLOR } = require("./text");

const ESC = "\x1b[";
const MOUSE_ON = `${ESC}?1000h${ESC}?1006h`; // report clicks (SGR format)
const MOUSE_OFF = `${ESC}?1006l${ESC}?1000l`;
const ENTER = `${ESC}?1049h${ESC}?25l${ESC}?7l${ESC}2J`; // alt screen, hide cursor, no line wrap, clear
const LEAVE = `${MOUSE_OFF}${ESC}?7h${ESC}?25h${ESC}?1049l`;
const SYNC_START = `${ESC}?2026h`;
const SYNC_END = `${ESC}?2026l`;

const REVEAL_MS = 700; // logo scan at start
const TYPE_MS = 22; // per tagline character
const SCENE_STEP_MS = 60;
const DECODE_STEP_MS = 36;
const FOOTER_COLOR = [90, 98, 120];
const GAP = 4; // between columns
const BULB_SPACE = BULB_WIDTH + 2; // right-hand strip reserved for the bulb

const nonEmptyRows = (rows) => rows.filter(([, v]) => v !== null && v !== undefined && v !== "");

class LiveView {
  constructor(config, opts = {}) {
    this.config = config;
    this.mood = opts.mood || null;
    this.speed = opts.speed || 1;
    this.fit = Boolean(opts.fit);
    this.stdin = opts.stdin || process.stdin;
    this.out = opts.stdout || process.stdout;
    this.live = config.live || {};
    this.sky = opts.sky || new Sky(config.sun || "auto");
    this.sound = opts.sound || new Sound({ enabled: false });
    this.theme = opts.theme || config.theme || "storm";

    this.t = 0; // animation clock in ms (stops while paused)
    this.paused = false;
    this.sys = { ...basicInfo(), machine: null, cpu: null, gpu: null, memory: null, disk: null, battery: null };
    this.hasFastfetch = null; // unknown until the first lookup finishes
    this.fetching = false;
    this.scene = null;
    this.sceneSteps = 0;
    this.lastStatusChange = 0;
    this.bulbBox = null; // where the bulb was drawn, for click detection
    this.updateLook(true);
  }

  // ───────────── lifecycle ─────────────

  run() {
    return new Promise((resolve) => {
      this.done = resolve;
      if (this.fit) {
        const { cols = 132, rows = 40 } = this.live.windowSize || {};
        this.out.write(`${ESC}8;${rows};${cols}t`); // ask the terminal window to resize
      }
      this.out.write(ENTER + (this.live.bulb !== false ? MOUSE_ON : ""));

      this.emergency = () => this.out.write(LEAVE); // if anything crashes, still restore the terminal
      process.on("exit", this.emergency);
      this.onSignal = () => this.quit();
      for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(sig, this.onSignal);
      this.onResize = () => (this.needsClear = true);
      this.out.on("resize", this.onResize);

      this.stdin.setRawMode(true);
      this.onData = (buf) => this.handleInput(buf.toString("latin1"));
      this.stdin.on("data", this.onData);
      this.stdin.resume();

      this.refreshHardware();
      this.hardwareTimer = setInterval(() => this.refreshHardware(), 30000); // memory / battery change

      this.last = Date.now();
      const fps = clamp(this.live.fps || 16, 4, 60);
      this.timer = setInterval(() => this.tick(), 1000 / fps);
      this.tick();
    });
  }

  quit() {
    if (this.stopped) return;
    this.stopped = true;
    clearInterval(this.timer);
    clearInterval(this.hardwareTimer);
    this.stdin.off("data", this.onData);
    try { this.stdin.setRawMode(false); } catch { /* terminal closed */ }
    this.stdin.pause();
    for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) process.off(sig, this.onSignal);
    this.out.off("resize", this.onResize);
    this.out.write(LEAVE);
    process.off("exit", this.emergency);
    this.done();
  }

  // ───────────── input: keys + mouse ─────────────

  handleInput(data) {
    // SGR mouse: ESC [ < button ; x ; y M (press) / m (release)
    data = data.replace(/\x1b\[<(\d+);(\d+);(\d+)([Mm])/g, (_, b, x, y, kind) => {
      if (kind === "M" && Number(b) === 0) this.click(Number(x), Number(y));
      return "";
    });
    // legacy X10 mouse: ESC [ M b x y (each + 32)
    data = data.replace(/\x1b\[M([\s\S])([\s\S])([\s\S])/g, (_, b, x, y) => {
      if ((b.charCodeAt(0) - 32) === 0) this.click(x.charCodeAt(0) - 32, y.charCodeAt(0) - 32);
      return "";
    });
    if (!data) return;
    if (data === "\u001b") return this.quit(); // Esc alone (not part of an arrow key etc.)
    for (const key of data) this.handleKey(key);
  }

  click(x, y) {
    const b = this.bulbBox; // 1-based terminal coordinates
    if (b && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) this.toggleSun();
  }

  handleKey(key) {
    if (key === "\u0003" || key === "q" || key === "Q") return this.quit();
    if (key === " " || key === "n") this.newTransmission();
    else if (key === "p") this.paused = !this.paused;
    else if (key === "+" || key === "=") this.speed = Math.min(4, this.speed * 1.25);
    else if (key === "-" || key === "_") this.speed = Math.max(0.25, this.speed / 1.25);
    else if (key === "r") this.refreshHardware();
    else if (key === "b") this.toggleSun();
    else if (key === "a") this.setSky(() => this.sky.auto());
    else if (key === "t") this.nextTheme();
    else if (key === "s") this.sound.enabled = !this.sound.enabled;
  }

  toggleSun() {
    this.setSky(() => this.sky.toggle());
    this.sound.play("click", { minGap: 80 });
  }

  setSky(change) {
    change();
    this.updateLook();
  }

  nextTheme() {
    const names = themeNames();
    this.theme = names[(names.indexOf(this.theme) + 1) % names.length];
    this.scene = null; // rebuilt for the new theme on the next frame
    this.updateLook(true);
  }

  // Recompute colors/moods when the theme or the time-of-day phase changes.
  updateLook(force = false) {
    const phase = this.sky.phase;
    if (!force && this.look && this.look.phase === phase && this.look.themeName === this.theme) return;
    const moodChanged = !this.look || this.look.themeName !== this.theme || this.look.phase !== phase;
    this.look = resolveLook(this.config, this.theme, phase);
    if (this.mood && !this.look.moods[this.mood]) this.mood = null; // mood belonged to another theme
    if (moodChanged) this.newTransmission();
  }

  async refreshHardware() {
    if (this.fetching || this.config.fastfetch === false) {
      if (this.config.fastfetch === false) this.hasFastfetch = false;
      return;
    }
    this.fetching = true;
    const ff = await fastfetchInfo();
    this.fetching = false;
    if (this.stopped) return;
    this.hasFastfetch = Boolean(ff);
    if (ff) Object.assign(this.sys, ff, { os: ff.os || this.sys.os });
  }

  newTransmission() {
    this.picks = pickLines(this.look.moods, this.mood);
    this.txStart = this.t;
    this.txBlock = null; // re-prepared for the current width on the next frame
  }

  tick() {
    const now = Date.now();
    if (!this.paused) this.t += (now - this.last) * this.speed;
    this.last = now;

    this.updateLook(); // in auto mode the phase follows the clock
    const every = (this.live.newTransmissionEvery || 9) * 1000;
    if (this.t - this.txStart > every) this.newTransmission();

    this.draw();
  }

  // ───────────── sections (each returns lines without indentation) ─────────────

  logoSection(width) {
    const { logo, name } = this.config;
    const { gradient } = this.look;
    const logoW = Math.max(0, ...logo.map(displayWidth));
    if (!logo.length || width < logoW) return [bold(gradientText(name.toUpperCase().split("").join(" "), gradient))];

    const t = this.t;
    const upto = t < REVEAL_MS ? Math.round((t / REVEAL_MS) * (logoW + 1)) : Infinity;
    let shimmer = null;
    if (t >= REVEAL_MS) {
      const cycle = (this.live.shimmerEvery || 6) * 1000;
      const phase = ((t - REVEAL_MS) % cycle) / 900; // each sweep takes 0.9s
      if (phase < 1) shimmer = { at: -0.25 + phase * 1.5, band: 0.2 };
    }
    return logoLines(logo, gradient, { upto, shimmer, indent: "" });
  }

  taglineSection(width) {
    const text = truncate(this.config.tagline || "", width - 2);
    const gs = graphemes(text);
    const typed = clamp(Math.floor((this.t - REVEAL_MS) / TYPE_MS), 0, gs.length);
    const blinkOn = Math.floor(this.t / 530) % 2 === 0 || typed < gs.length;
    return [dim(gs.slice(0, typed).join("")) + (blinkOn ? paint(CURSOR_COLOR, "▌") : " ")];
  }

  sceneSection(width) {
    const w = Math.min(60, width);
    if (w < 24) return [];
    if (!this.scene || this.scene.w !== w) {
      this.scene = createScene(this.look.scene, w, { sky: this.sky });
      for (let i = 0; i < 6; i++) this.scene.step({ allowFlash: false });
      this.scene.takeEvents();
      this.sceneSteps = Math.floor(this.t / SCENE_STEP_MS);
    }
    const due = Math.floor(this.t / SCENE_STEP_MS);
    for (; this.sceneSteps < due; this.sceneSteps++) this.scene.step();
    if (this.scene.takeEvents().includes("lightning")) this.sound.play("thunder");
    if (this.t - this.lastStatusChange > 4000) {
      this.scene.randomizeStatus();
      this.lastStatusChange = this.t;
    }
    return [...this.scene.lines(), "", this.scene.statusLine()];
  }

  transmissionSection(width) {
    if (!this.txBlock || this.txWidth !== width) {
      this.txBlock = prepareTransmission(this.picks, width);
      this.txWidth = width;
    }
    const frame = this.t < REVEAL_MS * 1.5 ? 0 : Math.floor((this.t - Math.max(this.txStart, REVEAL_MS * 1.5)) / DECODE_STEP_MS);
    const lines = transmissionLines(this.txBlock, Math.min(frame, DECODE_FRAMES), "");
    return this.look.title ? [transmissionTitle(this.look.title, width), ...lines] : lines;
  }

  infoSection(maxWidth, maxHeight) {
    const sys = { ...this.sys, uptime: formatUptime(os.uptime()) };
    const rows = nonEmptyRows(this.config.info(sys)).slice(0, Math.max(1, maxHeight - 2));
    const lines = box(rows, { stops: this.look.gradient, maxWidth });
    // rows cascade in at the start
    const shown = this.t < 300 ? 0 : Math.floor((this.t - 300) / 45) + 1;
    return lines.map((l, i) => (i < shown ? l : ""));
  }

  footer(cols) {
    const parts = [
      `${this.theme} · ${this.sky.label}`,
      "q quit",
      "b sun",
      "a auto",
      "t theme",
      `s sound ${this.sound.enabled ? "on" : "off"}`,
      "space next",
      this.paused ? "p resume" : "p pause",
      "+/- speed",
    ];
    if (this.hasFastfetch === false && this.config.fastfetch !== false) parts.push("brew install fastfetch for more info");
    if (this.speed !== 1) parts.push(`${this.speed.toFixed(2)}x`);
    const text = truncate(parts.join("  ·  "), cols - 2);
    return " ".repeat(Math.max(0, Math.floor((cols - displayWidth(text)) / 2))) + paint(FOOTER_COLOR, text);
  }

  // ───────────── layout ─────────────

  // Stack sections with blank lines between them; drop sections (in dropOrder)
  // until the stack fits maxHeight.
  stack(sections, maxHeight, dropOrder) {
    const keep = new Set(Object.keys(sections).filter((k) => sections[k].length));
    const build = () => {
      const out = [];
      for (const [k, lines] of Object.entries(sections)) {
        if (!keep.has(k)) continue;
        if (out.length) out.push("");
        out.push(...lines);
      }
      return out;
    };
    let lines = build();
    for (const k of dropOrder) {
      if (lines.length <= maxHeight) break;
      keep.delete(k);
      lines = build();
    }
    return lines.slice(0, maxHeight);
  }

  layout(cols, rows) {
    const avail = Math.max(1, rows - 2); // last row is the footer
    const info = this.infoSection(Math.max(20, cols - 4), avail);
    const boxW = displayWidth(info.find(Boolean) || box([["", ""]], { stops: this.look.gradient })[0]);
    const twoColumns = cols - boxW - GAP - 4 >= 56;

    if (twoColumns) {
      const leftW = Math.min(72, cols - boxW - GAP - 4);
      const left = this.stack(
        {
          logo: this.logoSection(leftW),
          tagline: this.taglineSection(leftW),
          scene: this.sceneSection(leftW),
          transmission: this.transmissionSection(leftW),
        },
        avail,
        ["tagline", "transmission", "scene"],
      );
      const right = info.slice(0, avail);
      const height = Math.max(left.length, right.length);
      const rightTop = Math.max(0, Math.floor((height - right.length) / 2));
      const lines = [];
      for (let i = 0; i < height; i++) {
        lines.push(padEnd(left[i] || "", leftW) + " ".repeat(GAP) + (right[i - rightTop] || ""));
      }
      return { lines, width: leftW + GAP + boxW };
    }

    const width = cols - 4;
    const lines = this.stack(
      {
        logo: this.logoSection(width),
        tagline: this.taglineSection(width),
        scene: this.sceneSection(width),
        transmission: this.transmissionSection(width),
        info,
      },
      avail,
      ["tagline", "transmission", "info", "scene"],
    );
    return { lines, width: Math.max(...lines.map(displayWidth)) };
  }

  draw() {
    const cols = this.out.columns || 80;
    const rows = this.out.rows || 24;
    const showBulb = this.live.bulb !== false && cols >= 70 && rows >= BULB_HEIGHT + 2;
    const contentCols = showBulb ? cols - BULB_SPACE : cols;
    const { lines, width } = this.layout(contentCols, rows);

    const left = " ".repeat(Math.max(0, Math.floor((contentCols - width) / 2)));
    const top = Math.max(0, Math.floor((rows - 1 - lines.length) / 2));
    const screen = [];
    for (let r = 0; r < rows - 1; r++) screen.push(lines[r - top] ? left + lines[r - top] : "");
    screen.push(this.footer(cols));

    // the bulb hangs from the very top row, in its own strip on the right
    const bulbX = cols - BULB_SPACE + 1; // 0-based column
    if (showBulb) {
      const bulb = bulbLines(this.sky, this.t);
      bulb.forEach((b, r) => (screen[r] = padEnd(screen[r], bulbX) + b));
      this.bulbBox = { x: bulbX + 2, y: 1, w: BULB_WIDTH - 2, h: BULB_HEIGHT }; // 1-based, a bit generous
    } else {
      this.bulbBox = null;
    }

    let out = "";
    if (this.needsClear || !this.prev || this.prev.length !== rows) {
      out += `${ESC}2J`;
      this.prev = Array(rows).fill(null);
      this.needsClear = false;
    }
    // only rewrite rows that actually changed since the last frame
    for (let r = 0; r < rows; r++) {
      if (screen[r] !== this.prev[r]) {
        out += `${ESC}${r + 1};1H${ESC}2K` + screen[r];
        this.prev[r] = screen[r];
      }
    }
    if (out) this.out.write(SYNC_START + out + SYNC_END);
  }
}

function runLive(config, opts) {
  return new LiveView(config, opts).run();
}

module.exports = { runLive, LiveView };
