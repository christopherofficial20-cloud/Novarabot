"use strict";
const { registerNovaraCommands } = require("../features/novara/commands");
function registerAllCommands() { registerNovaraCommands(); }
module.exports = { registerAllCommands };
