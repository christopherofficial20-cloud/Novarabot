"use strict";
const windows = new Map();
function allow(key, { limit = 5, windowMs = 10000 } = {}) {
  const now = Date.now();
  const prior = windows.get(key) || [];
  const recent = prior.filter(ts => now - ts < windowMs);
  if (recent.length >= limit) { windows.set(key, recent); return false; }
  recent.push(now);
  windows.set(key, recent);
  return true;
}
module.exports = { allow };
