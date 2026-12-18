"use strict";

const { bold, dim, gradientText } = require("./term");

class UsageError extends Error {}

const COMMANDS = new Set(["links"]);
const VALUE_OPTIONS = new Set(["-m", "--mood", "--speed", "-t", "--theme", "--sun"]);

// names: { moods: [...], themes: [...] } for validation
function parseArgs(argv, names = {}) {
  const moodNames = names.moods || [];
  const themeNames = names.themes || [];
  const opts = {
    help: false, version: false, animate: true, color: true, mood: null, speed: 1,
    live: false, window: false, fit: false,
    theme: null, sun: null, sound: null,
    command: null, commandArgs: [],
  };

  for (let i = 0; i < argv.length; i++) {
    let arg = argv[i];

    // subcommand: everything after it belongs to the command
    if (i === 0 && COMMANDS.has(arg)) {
      opts.command = arg;
      opts.commandArgs = argv.slice(1);
      break;
    }

    let value;
    if (arg.startsWith("--") && arg.includes("=")) {
      value = arg.slice(arg.indexOf("=") + 1);
      arg = arg.slice(0, arg.indexOf("="));
      if (!VALUE_OPTIONS.has(arg)) throw new UsageError(`option '${arg}' doesn't take a value`);
    }
    const takeValue = () => {
      if (value !== undefined) return value;
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("-")) throw new UsageError(`option '${arg}' needs a value`);
      i++;
      return next;
    };

    switch (arg) {
      case "-h":
      case "--help":
        opts.help = true;
        break;
      case "-v":
      case "--version":
        opts.version = true;
        break;
      case "-s":
      case "--static":
      case "--no-anim":
        opts.animate = false;
        break;
      case "--no-color":
        opts.color = false;
        break;
      case "-l":
      case "--live":
        opts.live = true;
        break;
      case "-w":
      case "--window":
        opts.window = true;
        break;
      case "--fit": // internal: used by --window to size the new window
        opts.fit = true;
        break;
      case "--sound":
        opts.sound = true;
        break;
      case "--no-sound":
        opts.sound = false;
        break;
      case "-m":
      case "--mood": {
        const mood = takeValue().toLowerCase();
        if (moodNames.length && !moodNames.includes(mood)) throw new UsageError(`unknown mood '${mood}' (choose: ${moodNames.join(", ")})`);
        opts.mood = mood;
        break;
      }
      case "-t":
      case "--theme": {
        const theme = takeValue().toLowerCase();
        if (themeNames.length && !themeNames.includes(theme)) throw new UsageError(`unknown theme '${theme}' (choose: ${themeNames.join(", ")})`);
        opts.theme = theme;
        break;
      }
      case "--sun": {
        const sun = takeValue().toLowerCase();
        if (!["on", "off", "auto"].includes(sun)) throw new UsageError(`--sun must be on, off or auto, got '${sun}'`);
        opts.sun = sun;
        break;
      }
      case "--speed": {
        const raw = takeValue();
        const n = Number(raw);
        if (!Number.isFinite(n) || n <= 0 || n > 20) throw new UsageError(`--speed needs a number between 0 and 20, got '${raw}'`);
        opts.speed = n;
        break;
      }
      default:
        throw new UsageError(arg.startsWith("-") ? `unknown option '${arg}'` : `unknown command '${arg}' (commands: ${[...COMMANDS].join(", ")})`);
    }
  }
  return opts;
}

function helpText(config, version, { gradient, themes, moods }) {
  const h = (s) => bold(gradientText(s, gradient));
  return `
  ${h(config.name)} ${dim("v" + version)}  ${dim("— " + config.tagline)}

  ${h("Usage")}
    akki [options]
    akki links [name|all]

  ${h("Modes")}
    akki                normal: animated intro, then back to your prompt
    -l, --live          endless fullscreen mode, runs until you quit
    -w, --window        open --live in a new terminal window

  ${h("Commands")}
    links               list your links and pick one to open
    links <name>        open one (github, blog, …; a prefix works too)
    links all           open all of them

  ${h("Options")}
    -t, --theme <name>  ${themes.join(", ")}
        --sun <mode>    auto (follows the clock), on or off
    -m, --mood <name>   three lines from one mood (${moods.join(", ")})
        --sound         thunder on lightning, click on the bulb ${dim("(--no-sound to mute)")}
    -s, --static        skip all animations ${dim("(alias: --no-anim)")}
        --speed <n>     animation speed, e.g. 2 = twice as fast
        --no-color      plain text output
    -v, --version       print the version
    -h, --help          show this help

  ${dim("Normal mode: press any key to skip the animation.")}
  ${dim("Live mode:   click the bulb or b sun on/off · a auto · t theme · s sound")}
  ${dim("             space next quotes · p pause · +/- speed · r refresh · q quit")}

  ${h("fastfetch")}
    If fastfetch is installed, akki adds Machine, CPU, GPU, Memory,
    Disk and Battery to the info box.

  ${h("Environment")}
    AKKI_NO_ANIM=1      always skip animations
    NO_COLOR=1          disable colors
    FORCE_COLOR=0..3    force a color level (0 off, 2 = 256 colors, 3 = truecolor)

  ${h("Customize")}
    src/config.js   name, tagline, logo, theme, links, moods, info rows, sound
    src/themes.js   theme colors, scenes and quotes
`;
}

module.exports = { parseArgs, helpText, UsageError };
