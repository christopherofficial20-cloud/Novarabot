"use strict";
const { registerNovaraCommands } = require("../features/novara/commands");
const { registerCommunityCommands } = require("../features/community/commands");
const { registerModerationCommands } = require("../features/moderation/commands");
const { registerAntideleteCommand } = require("../features/moderation/antidelete");
const { registerAnticallCommand } = require("../features/moderation/anticall");
const { registerBanCommands } = require("../features/moderation/ban");
const { registerTagNotAdminCommand } = require("../features/community/tagnotadmin");
const { registerUtilityCommands } = require("../features/utility/commands");
const { registerGameCommands } = require("../features/games/commands");
const { registerMediaCommands } = require("../features/media/commands");
const { registerWelcomeCommand } = require("../features/community/welcome");
const { registerGoodbyeCommand } = require("../features/community/goodbye");
const { registerTopMembersCommand } = require("../features/community/topmembers");
const { registerGroupInfoCommand } = require("../features/community/groupinfo");
const { registerGroupManageCommands } = require("../features/community/groupmanage");
const { registerStaffCommand } = require("../features/community/staff");
const { registerDeleteCommand } = require("../features/moderation/delete");
const { registerHidetagCommand } = require("../features/community/hidetag");
const { registerAutoLikeCommand } = require("../features/utility/autolike");
const { registerSaveStatusCommand } = require("../features/utility/savestatus");

function registerAllCommands() {
  registerNovaraCommands();
  registerCommunityCommands();
  registerModerationCommands();
  registerAntideleteCommand();
  registerAnticallCommand();
  registerBanCommands();
  registerTagNotAdminCommand();
  registerUtilityCommands();
  registerGameCommands();
  registerMediaCommands();
  registerWelcomeCommand();
  registerGoodbyeCommand();
  registerTopMembersCommand();
  registerGroupInfoCommand();
  registerGroupManageCommands();
  registerStaffCommand();
  registerDeleteCommand();
  registerHidetagCommand();
  registerAutoLikeCommand();
  registerSaveStatusCommand();
}

module.exports = { registerAllCommands };
