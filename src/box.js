"use strict";

const { bold, colorAt, displayWidth, gradientText, padEnd, paint, sanitize, truncate } = require("./term");

// Draws a rounded box around [label, value] rows.
// The border is colored separately from the content, so ANSI codes in the
// content are never split (this was the bug in v0.1).
function box(rows, { stops, keyColor = colorAt(stops, 0.5), maxWidth = Infinity, gap = 2 } = {}) {
  const clean = rows.map(([k, v]) => [sanitize(k), sanitize(v)]);
  const keyW = Math.max(0, ...clean.map(([k]) => displayWidth(k)));
  const longest = Math.max(0, ...clean.map(([, v]) => displayWidth(v)));
  const valueW = Math.max(1, Math.min(longest, maxWidth - 4 - keyW - gap)); // 4 = "│ " + " │"
  const inner = keyW + gap + valueW;

  const top = gradientText("╭" + "─".repeat(inner + 2) + "╮", stops);
  const bottom = gradientText("╰" + "─".repeat(inner + 2) + "╯", stops);
  const left = paint(colorAt(stops, 0), "│");
  const right = paint(colorAt(stops, 1), "│");

  const body = clean.map(([k, v]) => {
    const label = bold(paint(keyColor, padEnd(k, keyW)));
    const value = padEnd(truncate(v, valueW), valueW);
    return `${left} ${label}${" ".repeat(gap)}${value} ${right}`;
  });
  return [top, ...body, bottom];
}

module.exports = { box };
