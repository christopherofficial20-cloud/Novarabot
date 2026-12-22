"use strict";
require("dotenv").config();
const { start } = require("./app");

start().catch(error => {
  console.error("[NOVARA] startup failed:", error?.stack || error);
  process.exitCode = 1;
});
