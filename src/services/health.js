"use strict";
function getHealth() {
  return {
    status:"ok",
    service:"NOVARA",
    uptimeSeconds:Math.floor(process.uptime()),
    memoryBytes:process.memoryUsage().rss,
    node:process.version,
    timestamp:new Date().toISOString()
  };
}
module.exports = { getHealth };
