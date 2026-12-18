"use strict";

// Terminal helpers: color support detection, painting, display width and
// in-place redrawing. No dependencies.

const ESC = "\x1b[";
const ANSI_PATTERN = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g;

// ───────────── color level: 0 none, 1 basic 16, 2 256 colors, 3 truecolor ─────────────

function capability(env, platform) {
  if (/^(truecolor|24bit)$/i.test(env.COLORTERM || "")) return 3;
  if (env.WT_SESSION) return 3; // Windows Terminal
  if (["iTerm.app", "vscode", "WezTerm", "ghostty"].includes(env.TERM_PROGRAM)) return 3;
  if (platform === "win32") return 3; // Windows 10+ console
  if (/256/.test(env.TERM || "")) return 2; // e.g. macOS Terminal.app
  return 1;
}

function detectColorLevel(stream = process.stdout, env = process.env, platform = process.platform) {
  if (env.NO_COLOR !== undefined && env.NO_COLOR !== "") return 0;
  if (env.FORCE_COLOR !== undefined) {
    const forced = String(env.FORCE_COLOR).toLowerCase();
    if (forced === "0" || forced === "false") return 0;
    if (forced === "2" || forced === "3") return Number(forced);
    return Math.max(1, capability(env, platform));
  }
  if (!stream || !stream.isTTY || env.TERM === "dumb") return 0;
  return capability(env, platform);
}

let level = detectColorLevel();
const setColorLevel = (n) => { level = n; };
const getColorLevel = () => level;

// ───────────── color math ─────────────

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function colorAt(stops, t) {
  if (stops.length === 1) return stops[0];
  const seg = clamp(t, 0, 1) * (stops.length - 1);
  const i = Math.min(Math.floor(seg), stops.length - 2);
  return mix(stops[i], stops[i + 1], seg - i);
}

function to256([r, g, b]) {
  if (Math.abs(r - g) < 10 && Math.abs(g - b) < 10) {
    const v = (r + g + b) / 3; // near-gray: use the 24-step grayscale ramp
    if (v < 8) return 16;
    if (v > 238) return 231;
    return 232 + Math.round(((v - 8) / 230) * 23);
  }
  const q = (v) => (v < 48 ? 0 : v < 115 ? 1 : Math.min(5, Math.floor((v - 35) / 40)));
  return 16 + 36 * q(r) + 6 * q(g) + q(b);
}

const BASIC = [
  [30, 0, 0, 0], [31, 205, 49, 49], [32, 13, 188, 121], [33, 229, 229, 16],
  [34, 36, 114, 200], [35, 188, 63, 188], [36, 17, 168, 205], [37, 229, 229, 229],
  [90, 102, 102, 102], [91, 241, 76, 76], [92, 35, 209, 139], [93, 245, 245, 67],
  [94, 59, 142, 234], [95, 214, 112, 214], [96, 41, 184, 219], [97, 255, 255, 255],
];
function to16([r, g, b]) {
  let best = BASIC[0], bestD = Infinity;
  for (const c of BASIC) {
    const d = (c[1] - r) ** 2 + (c[2] - g) ** 2 + (c[3] - b) ** 2;
    if (d < bestD) { best = c; bestD = d; }
  }
  return best[0];
}

function fgCode(rgb) {
  if (level >= 3) return `${ESC}38;2;${rgb[0]};${rgb[1]};${rgb[2]}m`;
  if (level === 2) return `${ESC}38;5;${to256(rgb)}m`;
  return `${ESC}${to16(rgb)}m`;
}

// Each style closes with its own "off" code, so they nest safely with paint().
function paint(rgb, text) {
  if (!level || text === "") return text;
  return fgCode(rgb) + text + `${ESC}39m`;
}
const wrap = (on, off) => (text) => (level ? `${ESC}${on}m${text}${ESC}${off}m` : text);
const bold = wrap(1, 22);
const dim = wrap(2, 22);
const italic = wrap(3, 23);

// Paint a row of cells, emitting a color code only when the color changes.
// chars: array of plain graphemes, colors: array of [r,g,b] or null.
function paintRuns(chars, colors) {
  if (!level) return chars.join("");
  let out = "";
  let current = null;
  for (let i = 0; i < chars.length; i++) {
    const code = colors[i] ? fgCode(colors[i]) : null;
    if (code !== current) {
      out += code || `${ESC}39m`;
      current = code;
    }
    out += chars[i];
  }
  if (current) out += `${ESC}39m`;
  return out;
}

// ───────────── text width ─────────────

const stripAnsi = (text) => String(text).replace(ANSI_PATTERN, "");
const sanitize = (text) => stripAnsi(text == null ? "" : text).replace(/[\r\n\t\v\f]+/g, " ").replace(/[\x00-\x1f\x7f]/g, "");

const segmenter =
  typeof Intl === "object" && typeof Intl.Segmenter === "function"
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

function graphemes(text) {
  const s = String(text);
  return segmenter ? Array.from(segmenter.segment(s), (p) => p.segment) : Array.from(s);
}

// East Asian Wide / Fullwidth + emoji presentation ranges.
const WIDE = [
  [0x1100, 0x115f], [0x231a, 0x231b], [0x2329, 0x232a], [0x23e9, 0x23ec], [0x23f0, 0x23f0],
  [0x23f3, 0x23f3], [0x25fd, 0x25fe], [0x2614, 0x2615], [0x2648, 0x2653], [0x267f, 0x267f],
  [0x2693, 0x2693], [0x26a1, 0x26a1], [0x26aa, 0x26ab], [0x26bd, 0x26be], [0x26c4, 0x26c5],
  [0x26ce, 0x26ce], [0x26d4, 0x26d4], [0x26ea, 0x26ea], [0x26f2, 0x26f3], [0x26f5, 0x26f5],
  [0x26fa, 0x26fa], [0x26fd, 0x26fd], [0x2705, 0x2705], [0x270a, 0x270b], [0x2728, 0x2728],
  [0x274c, 0x274c], [0x274e, 0x274e], [0x2753, 0x2755], [0x2757, 0x2757], [0x2795, 0x2797],
  [0x27b0, 0x27b0], [0x27bf, 0x27bf], [0x2b1b, 0x2b1c], [0x2b50, 0x2b50], [0x2b55, 0x2b55],
  [0x2e80, 0x303e], [0x3041, 0x33ff], [0x3400, 0x4dbf], [0x4e00, 0x9fff], [0xa000, 0xa4cf],
  [0xa960, 0xa97f], [0xac00, 0xd7a3], [0xf900, 0xfaff], [0xfe10, 0xfe19], [0xfe30, 0xfe6f],
  [0xff00, 0xff60], [0xffe0, 0xffe6], [0x1f000, 0x1fbff], [0x20000, 0x3fffd],
];
const isWide = (cp) => WIDE.some(([lo, hi]) => cp >= lo && cp <= hi);

function graphemeWidth(g) {
  const cp = g.codePointAt(0);
  if (cp === undefined || cp < 0x20 || (cp >= 0x7f && cp < 0xa0)) return 0;
  if (/^[\u200b-\u200f\u2060\ufeff]+$/.test(g) || /^\p{M}+$/u.test(g)) return 0;
  if (g.includes("\ufe0f") && /\p{Extended_Pictographic}/u.test(g)) return 2;
  return isWide(cp) ? 2 : 1;
}

function displayWidth(text) {
  let w = 0;
  for (const g of graphemes(stripAnsi(text))) w += graphemeWidth(g);
  return w;
}

// Plain text only. Cuts at grapheme boundaries so it never splits a wide char.
function truncate(text, max, ellipsis = "…") {
  if (max <= 0) return "";
  if (displayWidth(text) <= max) return text;
  const room = max - displayWidth(ellipsis);
  let out = "";
  let w = 0;
  for (const g of graphemes(text)) {
    const gw = graphemeWidth(g);
    if (w + gw > room) break;
    out += g;
    w += gw;
  }
  return out + ellipsis;
}

const padEnd = (text, width) => text + " ".repeat(Math.max(0, width - displayWidth(text)));

// Plain text only: colors each visible grapheme along the gradient.
function gradientText(text, stops) {
  const gs = graphemes(text);
  const n = gs.length;
  const colors = gs.map((g, i) => (/^\s$/.test(g) ? null : colorAt(stops, n > 1 ? i / (n - 1) : 0)));
  return paintRuns(gs, colors);
}

// ───────────── cursor + redraw ─────────────

const cursor = {
  hide: `${ESC}?25l`,
  show: `${ESC}?25h`,
  up: (n) => (n > 0 ? `${ESC}${n}A` : ""),
  clearLine: `${ESC}2K`,
};
const SYNC_START = `${ESC}?2026h`; // synchronized output: no flicker where supported
const SYNC_END = `${ESC}?2026l`;

// A block of lines that can be redrawn in place. When `live` is false
// (no animation / not a TTY), only final() prints, as plain lines.
class Region {
  constructor(stream, live) {
    this.stream = stream;
    this.live = live;
    this.height = 0;
  }

  render(lines) {
    if (!this.live) return;
    let out = SYNC_START + cursor.up(this.height);
    const total = Math.max(lines.length, this.height);
    for (let i = 0; i < total; i++) out += "\r" + cursor.clearLine + (lines[i] ?? "") + "\n";
    if (lines.length < this.height) out += cursor.up(this.height - lines.length);
    this.stream.write(out + SYNC_END);
    this.height = lines.length;
  }

  final(lines) {
    if (this.live) this.render(lines);
    else this.stream.write(lines.map((l) => l + "\n").join(""));
  }
}

module.exports = {
  detectColorLevel, setColorLevel, getColorLevel,
  clamp, mix, colorAt, to256, to16,
  paint, bold, dim, italic, paintRuns, gradientText,
  stripAnsi, sanitize, graphemes, graphemeWidth, displayWidth, truncate, padEnd,
  cursor, Region,
};
