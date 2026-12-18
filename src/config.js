"use strict";

// ─────────────────────────────── akki config ───────────────────────────────
// Everything you'd normally want to change lives in this file.
// Colors are [r, g, b]. Save the file and run `akki` again to see changes.
// ────────────────────────────────────────────────────────────────────────────

module.exports = {
  name: "akki",
  tagline: "build things. break things. ship things.",

  // Theme: storm, sakura, cyberpunk, matrix or void (see src/themes.js for
  // their colors, scenes and quotes). Override for one run: akki --theme sakura
  theme: "storm",

  // Sun: "auto" follows the time of day (night → dawn → day → dusk),
  // "on" / "off" force it. In live mode, click the bulb (or press b) to toggle.
  sun: "auto",

  // Big logo. Each line is drawn with the gradient. "█" cells get full color,
  // the outline characters (╗ ═ ║ ╝ …) are drawn darker for a 3D look.
  // Generate new art at https://patorjk.com/software/taag  (font: "ANSI Shadow").
  logo: [
    " █████╗ ██╗  ██╗██╗  ██╗██╗",
    "██╔══██╗██║ ██╔╝██║ ██╔╝██║",
    "███████║█████╔╝ █████╔╝ ██║",
    "██╔══██║██╔═██╗ ██╔═██╗ ██║",
    "██║  ██║██║  ██╗██║  ██╗██║",
    "╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝",
  ],

  animation: {
    enabled: true, // false = always print instantly
    speed: 1, // 2 = twice as fast, 0.5 = half speed
  },

  // `akki --live` / `akki --window`: the endless fullscreen mode.
  live: {
    fps: 16,
    newTransmissionEvery: 9, // seconds between new quote sets
    shimmerEvery: 6, // seconds between logo shimmers
    windowSize: { cols: 132, rows: 40 }, // size of the window `--window` opens
    bulb: true, // the clickable hanging bulb in the top-right corner
  },

  // Sounds (off by default). Thunder on lightning + a click on the bulb.
  // Turn on for one run with `akki --sound`, or press s in live mode.
  sound: {
    enabled: false,
    volume: 0.6, // 0..1
  },

  // `akki links` opens these. Replace the placeholders with your real URLs.
  links: {
    portfolio: "https://my-portfolio-psi-six-8xrdqc5l71.vercel.app",
    blog: "https://akki-tells.vercel.app",
    github: "https://github.com/GuptaAkshat23",
    linkedin: "https://www.linkedin.com/in/akshat-gupta-823516285",
  },

  // Use fastfetch (if installed) for CPU / GPU / memory / disk / battery rows.
  fastfetch: true,

  // Turn whole sections on/off.
  sections: {
    logo: true,
    tagline: true,
    weather: true,
    transmission: true,
    info: true,
  },

  // One random line from each mood is shown (or three from one mood with
  // `akki --mood <name>`). The current theme adds its own mood (see themes.js)
  // and the time of day adds one more (see `phases` below).
  // Add your own moods: name -> { tag, colors, lines }.
  moods: {
    anime: {
      tag: "覚醒",
      colors: [
        [255, 94, 140],
        [180, 120, 255],
      ],
      lines: [
        "every arc starts with a loss. stay for the training montage.",
        "the main character never asks permission to level up.",
        "power-up loading... unlocks only when you refuse to quit.",
        "the sky changes before the hero does.",
        "final form is just v1.0 with better lighting.",
        "rivals are teammates who haven't been written in yet.",
      ],
    },
    code: {
      tag: "コード",
      colors: [
        [80, 250, 160],
        [72, 198, 239],
      ],
      lines: [
        "it works on my machine. so does the storm.",
        "0 errors. 0 warnings. 0 hours of sleep.",
        "commit early, push often, fear nothing but a dirty main.",
        "segfaults are the universe asking you to look closer.",
        "rewriting it from scratch. again. it's a lifestyle.",
        "the bug was never in the code. it was in the assumption.",
      ],
    },
  },

  // Time of day: title of the transmission + a mood line for each phase.
  phases: {
    night: {
      title: "夜の通信 · night shift",
      tag: "夜",
      colors: [
        [120, 130, 255],
        [190, 160, 255],
      ],
      lines: [
        "3am thoughts compile faster.",
        "the world is asleep. the terminal is not.",
        "night shift: lights low, focus high.",
        "moonlight and merge conflicts.",
        "one more commit, then sleep. (it's never one more.)",
      ],
    },
    dawn: {
      title: "朝の通信 · first light",
      tag: "朝",
      colors: [
        [255, 170, 120],
        [255, 220, 150],
      ],
      lines: [
        "sunrise. fresh branch, clean slate.",
        "first light, first commit.",
        "the sky is booting up.",
        "early bird gets the green CI.",
      ],
    },
    day: {
      title: "昼の通信 · daylight transmission",
      tag: "昼",
      colors: [
        [255, 215, 100],
        [120, 220, 255],
      ],
      lines: [
        "daylight mode: ship it while the sun's up.",
        "full brightness. full send.",
        "touch grass, then push code.",
        "high noon. high throughput.",
      ],
    },
    dusk: {
      title: "夕の通信 · golden hour",
      tag: "夕",
      colors: [
        [255, 130, 100],
        [200, 120, 255],
      ],
      lines: [
        "golden hour for golden commits.",
        "the sun is logging off. you aren't.",
        "sunset deploys hit different.",
        "orange sky, green checks.",
      ],
    },
  },

  // Rows of the info box. `sys` comes from src/sys.js; return any [label, value] pairs.
  // Rows whose value is null are hidden (e.g. CPU/GPU when fastfetch isn't installed).
  info: (sys) => [
    ["User", sys.user],
    ["Host", sys.host],
    ["Machine", sys.machine],
    ["OS", sys.os],
    ["CPU", sys.cpu],
    ["GPU", sys.gpu],
    ["Memory", sys.memory],
    ["Disk", sys.disk],
    ["Battery", sys.battery],
    ["Shell", sys.shell],
    ["Terminal", sys.terminal],
    ["Node", process.version],
    ["Uptime", sys.uptime],
    ["Time", new Date().toLocaleString()],
  ],
};
