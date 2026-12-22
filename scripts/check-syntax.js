"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const roots = ["src", "scripts", "test"];
const files = [];
function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes:true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && full.endsWith(".js") && !full.split(path.sep).includes("legacy")) files.push(full);
  }
}
roots.forEach(walk);
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding:"utf8" });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout);
    process.exit(result.status || 1);
  }
}
console.log("Syntax OK:", files.length, "JavaScript files checked.");
