"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");

const ROOT = path.resolve(process.env.WHATSAPP_SESSIONS_ROOT || "./sessions/whatsapp-multi");
const MAX_FILES = 30;

async function inspectDirectory(directory, root, files, totals) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    const stat = await fs.lstat(fullPath);
    // Never follow symlinks: this endpoint must inspect only files physically
    // inside the configured WhatsApp session volume.
    if (stat.isSymbolicLink()) continue;
    if (stat.isDirectory()) {
      await inspectDirectory(fullPath, root, files, totals);
    } else if (stat.isFile()) {
      totals.usedBytes += stat.size;
      totals.fileCount += 1;
      files.push({ path: path.relative(root, fullPath), sizeBytes: stat.size });
    }
  }
}

async function getVolumeDiagnostics() {
  const statfs = await fs.statfs(ROOT);
  const totals = { usedBytes: 0, fileCount: 0 };
  const files = [];
  await inspectDirectory(ROOT, ROOT, files, totals);
  files.sort((a, b) => b.sizeBytes - a.sizeBytes);
  return {
    mountPath: ROOT,
    usedBytes: totals.usedBytes,
    freeBytes: Number(statfs.bavail) * Number(statfs.bsize),
    totalBytes: Number(statfs.blocks) * Number(statfs.bsize),
    fileCount: totals.fileCount,
    largestFiles: files.slice(0, MAX_FILES)
  };
}

module.exports = { getVolumeDiagnostics };
