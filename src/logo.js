"use strict";

const { bold, clamp, colorAt, gradientText, graphemes, displayWidth, mix, paintRuns, getColorLevel } = require("./term");

const INDENT = "  ";
const WHITE = [255, 255, 255];
const SHADOW = [24, 24, 36];

function cellColor(ch, x, y, width, height, stops, shimmer) {
  let c = colorAt(stops, width > 1 ? x / (width - 1) : 0);
  if (ch !== "█") c = mix(c, SHADOW, 0.45); // outline strokes sit "behind" the blocks
  if (shimmer) {
    // diagonal band of light sweeping across
    const pos = (x + y * 2) / (width + height * 2);
    const k = clamp(1 - Math.abs(pos - shimmer.at) / shimmer.band, 0, 1);
    if (k > 0) c = mix(c, WHITE, k * 0.85);
  }
  return c;
}

function logoLines(logo, stops, { upto = Infinity, shimmer = null, indent = INDENT } = {}) {
  const width = Math.max(...logo.map(displayWidth));
  return logo.map((line, y) => {
    const chars = [];
    const colors = [];
    graphemes(line).forEach((ch, x) => {
      if (ch === " ") {
        chars.push(" ");
        colors.push(null);
      } else if (x < upto) {
        chars.push(ch);
        colors.push(cellColor(ch, x, y, width, logo.length, stops, shimmer));
      } else if (x === upto) {
        chars.push("█"); // the scanning "write head"
        colors.push(WHITE);
      } else {
        chars.push(" ");
        colors.push(null);
      }
    });
    return indent + paintRuns(chars, colors);
  });
}

async function showLogo(ctx, config) {
  const { logo } = config;
  const { gradient } = ctx.look;
  const width = Math.max(...logo.map(displayWidth));
  const region = ctx.region();

  if (!logo.length || ctx.cols < width + INDENT.length + 2) {
    // too narrow for the big art: compact fallback
    region.final([INDENT + bold(gradientText(config.name.toUpperCase().split("").join(" "), gradient))]);
    return;
  }

  if (ctx.anim.active) {
    const steps = 16;
    await ctx.anim.frames(steps + 1, 22, (i) =>
      region.render(logoLines(logo, gradient, { upto: Math.round((i / steps) * (width + 1)) })),
    );
    if (getColorLevel() > 0) {
      const sweeps = 20;
      await ctx.anim.frames(sweeps, 26, (i) =>
        region.render(logoLines(logo, gradient, { shimmer: { at: -0.25 + (i / (sweeps - 1)) * 1.5, band: 0.2 } })),
      );
    }
  }
  region.final(logoLines(logo, gradient));
}

module.exports = { showLogo, logoLines };
