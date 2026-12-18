"use strict";

// Combines the theme + time of day into one "look" that every part of akki
// draws with: gradient, moods, transmission title and scene name.

const themes = require("./themes");
const { tintStops } = require("./sky");

function resolveLook(config, themeName, phase) {
  const name = themes[themeName] ? themeName : "storm";
  const theme = themes[name];
  const p = (config.phases && config.phases[phase]) || null;
  const moods = { ...config.moods, [theme.mood.name]: theme.mood };
  if (p) moods.time = { tag: p.tag, colors: p.colors, lines: p.lines };
  return {
    themeName: name,
    phase,
    gradient: tintStops(theme.gradient, phase),
    moods,
    title: p ? p.title : "night transmission",
    scene: theme.scene,
  };
}

const themeNames = () => Object.keys(themes);

// every mood name that exists in some theme (for validating --mood)
function allMoodNames(config) {
  return [...new Set([...Object.keys(config.moods), ...Object.values(themes).map((t) => t.mood.name), "time"])];
}

module.exports = { resolveLook, themeNames, allMoodNames };
