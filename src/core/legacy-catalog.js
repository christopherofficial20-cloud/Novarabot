"use strict";
const manifest = require("../legacy/knightbot/manifest.json");
function listLegacyCommands() { return manifest.commands || []; }
module.exports = { listLegacyCommands };
