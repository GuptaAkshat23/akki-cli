"use strict";

const { HEIGHT } = require("./base");
const { StormScene } = require("./storm");
const { SakuraScene } = require("./sakura");
const { MatrixScene } = require("./matrix");
const { CyberpunkScene } = require("./cyberpunk");
const { VoidScene } = require("./void");

// To add a scene: make a class extending Scene (see base.js), register it here,
// then point a theme at it in src/themes.js.
const SCENES = {
  storm: StormScene,
  sakura: SakuraScene,
  matrix: MatrixScene,
  cyberpunk: CyberpunkScene,
  void: VoidScene,
};

function createScene(name, width, opts) {
  const SceneClass = SCENES[name] || StormScene;
  return new SceneClass(width, opts);
}

module.exports = { createScene, SCENES, HEIGHT };
