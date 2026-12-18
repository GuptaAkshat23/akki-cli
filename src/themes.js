"use strict";

// Themes: each one has its own gradient, scene and a mood of quotes that
// joins the anime + code moods from config.js. Add your own freely.

module.exports = {
  storm: {
    description: "dark clouds, wind and lightning",
    gradient: [[255, 94, 98], [255, 195, 113], [72, 198, 239]],
    scene: "storm",
    mood: {
      name: "storm",
      tag: "嵐",
      colors: [[160, 175, 205], [72, 198, 239]],
      lines: [
        "the clouds are compiling something heavy tonight.",
        "wind at 40 knots. focus at 100%.",
        "grey skies, green tests.",
        "let the rain handle the noise. you handle the logic.",
        "dark weather, bright terminal.",
        "thunder is just the sky pushing to prod.",
      ],
    },
  },

  sakura: {
    description: "cherry blossoms on a soft breeze",
    gradient: [[255, 183, 213], [255, 121, 176], [186, 140, 255]],
    scene: "sakura",
    mood: {
      name: "sakura",
      tag: "桜",
      colors: [[255, 170, 205], [255, 120, 170]],
      lines: [
        "petals fall slowly. deadlines don't.",
        "bloom season: refactor whatever has been dormant.",
        "every petal lands somewhere. so will this PR.",
        "soft wind, sharp code.",
        "spring patch notes: everything is a little prettier.",
        "the branch is in bloom. so is the git graph.",
      ],
    },
  },

  cyberpunk: {
    description: "neon city in the rain",
    gradient: [[255, 0, 170], [160, 60, 255], [0, 240, 255]],
    scene: "cyberpunk",
    mood: {
      name: "neon",
      tag: "電脳",
      colors: [[255, 60, 200], [0, 240, 255]],
      lines: [
        "the city never sleeps. neither does the build server.",
        "neon rain, dark mode, zero latency.",
        "jack in. compile. jack out before sunrise.",
        "chrome on the outside, clean code on the inside.",
        "every sign in this city is a status code.",
        "low battery, high voltage.",
      ],
    },
  },

  matrix: {
    description: "falling green code",
    gradient: [[0, 255, 120], [0, 190, 80], [170, 255, 190]],
    scene: "matrix",
    mood: {
      name: "matrix",
      tag: "夢",
      colors: [[0, 255, 120], [170, 255, 190]],
      lines: [
        "the code is falling. read it anyway.",
        "wake up. the tests are still red.",
        "every glitch is a door left open.",
        "follow the stack trace all the way down.",
        "reality is just a well-documented API.",
        "the simulation runs on legacy code. trust me.",
      ],
    },
  },

  void: {
    description: "deep space, drifting planet, shooting stars",
    gradient: [[150, 120, 255], [90, 110, 210], [200, 205, 255]],
    scene: "void",
    mood: {
      name: "void",
      tag: "虚空",
      colors: [[170, 140, 255], [150, 210, 255]],
      lines: [
        "out here, even the fans sound quiet.",
        "the void compiled. it returned nothing. perfect.",
        "null is just the universe being honest.",
        "drifting between commits, orbiting the deadline.",
        "stars are just old pixels still rendering.",
        "zero gravity, zero dependencies.",
      ],
    },
  },
};
