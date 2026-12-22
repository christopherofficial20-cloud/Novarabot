"use strict";
const providers = new Map();
function registerProvider(name, provider) {
  if (!name || typeof provider?.execute !== "function") throw new TypeError("Invalid media provider.");
  providers.set(name, provider);
}
function getProvider(name) { return providers.get(name) || null; }
module.exports = { registerProvider, getProvider };
