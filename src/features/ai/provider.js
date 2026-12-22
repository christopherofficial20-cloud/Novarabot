"use strict";
async function generateText() {
  if (process.env.FEATURE_AI !== "true") throw new Error("AI feature is disabled.");
  throw new Error("No AI provider adapter has been configured.");
}
module.exports = { generateText };
