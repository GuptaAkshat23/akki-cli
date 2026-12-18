#!/usr/bin/env node
"use strict";

require("../src/main")
  .run(process.argv.slice(2))
  .catch((err) => {
    process.stdout.write("\x1b[?25h"); // never leave the cursor hidden
    process.stderr.write(`akki: ${err && err.stack ? err.stack : err}\n`);
    process.exitCode = 1;
  });
