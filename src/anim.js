"use strict";

const { cursor } = require("./term");

// Drives all animation timing. Any key press skips to the final frames;
// Ctrl+C exits cleanly (cursor and terminal mode are always restored).
class Animator {
  constructor({ enabled, speed = 1, stdin = process.stdin, stdout = process.stdout }) {
    this.enabled = Boolean(enabled);
    this.speed = speed > 0 ? speed : 1;
    this.stdin = stdin;
    this.stdout = stdout;
    this.skipped = false;
    this.waiters = new Set();
    this.started = false;
  }

  get active() {
    return this.enabled && !this.skipped;
  }

  start() {
    if (!this.enabled || this.started) return;
    this.started = true;

    this.stdout.write(cursor.hide);
    this.restoreCursor = () => this.stdout.write(cursor.show);
    process.on("exit", this.restoreCursor);

    this.onSignal = (signal) => {
      this.stop();
      process.exit(signal === "SIGINT" ? 130 : 143);
    };
    process.once("SIGINT", this.onSignal);
    process.once("SIGTERM", this.onSignal);

    if (this.stdin.isTTY && typeof this.stdin.setRawMode === "function") {
      try {
        this.stdin.setRawMode(true);
        this.rawMode = true;
        this.onKey = (buf) => {
          if (buf.toString().includes("\u0003")) this.onSignal("SIGINT"); // Ctrl+C in raw mode
          else this.skip();
        };
        this.stdin.on("data", this.onKey);
        this.stdin.resume();
      } catch {
        this.rawMode = false;
      }
    }
  }

  skip() {
    this.skipped = true;
    for (const wake of this.waiters) wake();
    this.waiters.clear();
  }

  sleep(ms) {
    if (!this.active || ms <= 0) return Promise.resolve();
    return new Promise((resolve) => {
      const wake = () => {
        clearTimeout(timer);
        this.waiters.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, ms / this.speed);
      this.waiters.add(wake);
    });
  }

  // Calls draw(i) for each frame, waiting `delay` ms between frames.
  async frames(count, delay, draw) {
    for (let i = 0; i < count && this.active; i++) {
      draw(i);
      await this.sleep(delay);
    }
  }

  stop() {
    if (!this.started) return;
    this.started = false;
    if (this.onKey) {
      this.stdin.off("data", this.onKey);
      this.onKey = null;
    }
    if (this.rawMode) {
      try { this.stdin.setRawMode(false); } catch { /* terminal already gone */ }
      this.rawMode = false;
      this.stdin.pause();
    }
    process.off("SIGINT", this.onSignal);
    process.off("SIGTERM", this.onSignal);
    this.restoreCursor();
    process.off("exit", this.restoreCursor);
  }
}

module.exports = { Animator };
