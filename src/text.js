"use strict";

const {
  colorAt, displayWidth, gradientText, graphemeWidth, graphemes, mix, padEnd, paint, paintRuns, truncate,
} = require("./term");

const INDENT = "  ";
const SCRAMBLE = "!<>-_\\/[]{}=+*^?#$%&01";
const CURSOR_COLOR = [72, 198, 239];
const ARROW_COLOR = [110, 118, 140];
const NOISE_TINT = [60, 64, 84];
const DECODE_FRAMES = 18;

// Prints one line with a typewriter effect and a block cursor.
async function typeLine(ctx, text, style = (s) => s) {
  const region = ctx.region();
  text = truncate(text, ctx.cols - INDENT.length - 2); // a wrapped line would break in-place redraws
  const gs = graphemes(text);
  if (ctx.anim.active) {
    for (let i = 1; i <= gs.length && ctx.anim.active; i++) {
      region.render([INDENT + style(gs.slice(0, i).join("")) + paint(CURSOR_COLOR, "▌")]);
      await ctx.anim.sleep(gs[i - 1] === " " ? 8 : 16);
    }
  }
  region.final([INDENT + style(text)]);
}

// One random line per mood, or three different lines from a single mood.
function pickLines(moods, only, rng = Math.random) {
  if (only) {
    const mood = moods[only];
    const pool = [...mood.lines];
    const out = [];
    while (out.length < 3 && pool.length) {
      out.push({ mood, text: pool.splice(Math.floor(rng() * pool.length), 1)[0] });
    }
    return out;
  }
  return Object.values(moods)
    .filter((m) => m.lines && m.lines.length)
    .map((mood) => ({ mood, text: mood.lines[Math.floor(rng() * mood.lines.length)] }));
}

// ───────────── the "decoding transmission" block ─────────────

// Prepares picked lines to fit `width` columns (indent not included).
function prepareTransmission(picks, width, rng = Math.random) {
  const tagW = Math.max(0, ...picks.map((p) => displayWidth(p.mood.tag)));
  const textW = Math.max(8, width - tagW - 4);
  const rows = picks.map((p) => {
    const text = truncate(p.text, textW);
    const n = graphemes(text).length;
    // each character locks in at its own frame, sweeping roughly left -> right
    const reveal = Array.from({ length: n }, (_, j) => 1 + Math.floor((j / n) * DECODE_FRAMES * 0.6 + rng() * DECODE_FRAMES * 0.4));
    return { mood: p.mood, text, reveal };
  });
  return { tagW, rows };
}

function scrambled(text, frame, reveal, stops, rng) {
  const gs = graphemes(text);
  const n = gs.length;
  const chars = [];
  const colors = [];
  gs.forEach((g, j) => {
    const base = colorAt(stops, n > 1 ? j / (n - 1) : 0);
    if (g === " " || frame >= reveal[j]) {
      chars.push(g);
      colors.push(g === " " ? null : base);
    } else {
      // keep the same display width even if the real char is wide
      for (let k = 0; k < graphemeWidth(g); k++) {
        chars.push(SCRAMBLE[Math.floor(rng() * SCRAMBLE.length)]);
        colors.push(mix(base, NOISE_TINT, 0.55));
      }
    }
  });
  return paintRuns(chars, colors);
}

// Lines for one frame of the decode. frame >= DECODE_FRAMES gives the final text.
function transmissionLines({ tagW, rows }, frame, indent = INDENT, rng = Math.random) {
  return rows.map((r) => {
    const prefix = indent + paint(r.mood.colors[0], padEnd(r.mood.tag, tagW)) + "  " + paint(ARROW_COLOR, "❯") + " ";
    const body = frame >= DECODE_FRAMES ? gradientText(r.text, r.mood.colors) : scrambled(r.text, frame, r.reveal, r.mood.colors, rng);
    return prefix + body;
  });
}

const transmissionTitle = (title, width) => paint(ARROW_COLOR, truncate(`── ${title} ──`, width));

async function showTransmission(ctx, rng = Math.random) {
  const picks = pickLines(ctx.look.moods, ctx.mood, rng);
  if (!picks.length) return;

  if (ctx.look.title) {
    await typeLine(ctx, `── ${ctx.look.title} ──`, (s) => paint(ARROW_COLOR, s));
  }

  const block = prepareTransmission(picks, ctx.cols - INDENT.length - 1, rng);
  const region = ctx.region();
  if (ctx.anim.active) {
    await ctx.anim.frames(DECODE_FRAMES, 36, (f) => region.render(transmissionLines(block, f, INDENT, rng)));
  }
  region.final(transmissionLines(block, DECODE_FRAMES));
}

module.exports = {
  typeLine, pickLines, showTransmission,
  prepareTransmission, transmissionLines, transmissionTitle, DECODE_FRAMES,
  CURSOR_COLOR,
};
