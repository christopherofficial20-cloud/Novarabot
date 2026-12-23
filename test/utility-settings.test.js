"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createSettingsSnapshot, formatSettings } = require("../src/features/utility/settings");

test("settings snapshot reports configured providers without exposing secrets", () => {
  const snapshot = createSettingsSnapshot({
    platform:"whatsapp",
    chatId:"123@g.us",
    env:{
      FEATURE_AI:"true", AI_API_URL:"https://ai.example/v1/chat/completions",
      AI_API_KEY:"private-secret", AI_MODEL:"test-model",
      TRANSLATE_API_URL:"https://translate.example", GIPHY_API_KEY:"private-giphy-secret"
    },
    configs:{
      autoread:{enabled:true}, autotyping:{enabled:false},
      antilink:{enabled:true}, antibadword:{enabled:false},
      welcome:{enabled:true}, goodbye:{enabled:false}
    }
  });
  const output = formatSettings(snapshot);
  assert.match(output,/AI: ON/);
  assert.match(output,/Tradiksyon: ON/);
  assert.match(output,/Rechèch GIF: ON/);
  assert.match(output,/Antilink: ON/);
  assert.match(output,/Welcome: ON/);
  assert.doesNotMatch(output,/private-secret|private-giphy-secret/);
});

test("AI remains off unless feature flag and all required settings are present", () => {
  const snapshot = createSettingsSnapshot({
    env:{FEATURE_AI:"true",AI_API_URL:"https://ai.example",AI_MODEL:"model"},
    configs:{}
  });
  assert.equal(snapshot.ai,false);
});

test("direct messages do not display group-only settings", () => {
  const snapshot = createSettingsSnapshot({platform:"whatsapp",chatId:"456@s.whatsapp.net",env:{},configs:{}});
  const output = formatSettings(snapshot);
  assert.equal(snapshot.group,null);
  assert.match(output,/anndan yon gwoup WhatsApp/);
});
