"use strict";
const { registerNovaraCommands } = require("../features/novara/commands");
const { registerCommunityCommands } = require("../features/community/commands");
const { registerModerationCommands } = require("../features/moderation/commands");
const { registerUtilityCommands } = require("../features/utility/commands");
const { registerGameCommands } = require("../features/games/commands");

function registerAllCommands() {
  registerNovaraCommands();
  registerCommunityCommands();
  registerModerationCommands();
  registerUtilityCommands();
  registerGameCommands();
}

module.exports = { registerAllCommands };
