"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { generateText } = require("./provider");

const envKeys = ["FEATURE_AI", "AI_API_URL", "AI_API_KEY", "AI_MODEL"];
function withEnv(values, fn) {
  const previous = Object.fromEntries(envKeys.map(key => [key, process.env[key]]));
  for (const key of envKeys) {
    if (Object.hasOwn(values, key)) process.env[key] = values[key];
    else delete process.env[key];
  }
  return Promise.resolve().then(fn).finally(() => {
    for (const key of envKeys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  });
}

test("AI provider refuses requests when the feature is disabled", async () => {
  await withEnv({ FEATURE_AI: "false", AI_API_URL: "https://ai.example/v1/chat", AI_API_KEY: "test-key", AI_MODEL: "test-model" },
    () => assert.rejects(generateText("hello"), /AI feature is disabled/));
});

test("AI provider reports missing configuration without making a request", async () => {
  await withEnv({ FEATURE_AI: "true", AI_API_URL: "https://ai.example/v1/chat", AI_API_KEY: "", AI_MODEL: "test-model" },
    () => assert.rejects(generateText("hello"), /AI poko konfigire/));
});

test("AI provider sends the configured model and prompt with bearer auth", async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "  Bonjou NOVARA  " } }] }) };
  };
  try {
    const answer = await withEnv({ FEATURE_AI: "true", AI_API_URL: "https://ai.example/v1/chat", AI_API_KEY: "secret-test-key", AI_MODEL: "model-test" },
      () => generateText("  teste prompt  "));
    assert.equal(answer, "Bonjou NOVARA");
    assert.equal(request.url, "https://ai.example/v1/chat");
    assert.equal(request.options.method, "POST");
    assert.equal(request.options.headers.Authorization, "Bearer secret-test-key");
    const body = JSON.parse(request.options.body);
    assert.equal(body.model, "model-test");
    assert.equal(body.messages[0].role, "user");
    assert.equal(body.messages[0].content, "  teste prompt  ");
  } finally {
    global.fetch = originalFetch;
  }
});

test("AI provider surfaces upstream HTTP errors", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: false, status: 503 });
  try {
    await withEnv({ FEATURE_AI: "true", AI_API_URL: "https://ai.example/v1/chat", AI_API_KEY: "test-key", AI_MODEL: "test-model" },
      () => assert.rejects(generateText("hello"), /HTTP 503/));
  } finally {
    global.fetch = originalFetch;
  }
});

test("AI provider rejects empty responses and caps output at 6000 characters", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "   " } }] }) });
  try {
    await withEnv({ FEATURE_AI: "true", AI_API_URL: "https://ai.example/v1/chat", AI_API_KEY: "test-key", AI_MODEL: "test-model" },
      () => assert.rejects(generateText("hello"), /pa retounen tèks/));
    global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: "x".repeat(7000) } }] }) });
    const answer = await withEnv({ FEATURE_AI: "true", AI_API_URL: "https://ai.example/v1/chat", AI_API_KEY: "test-key", AI_MODEL: "test-model" },
      () => generateText("hello"));
    assert.equal(answer.length, 6000);
  } finally {
    global.fetch = originalFetch;
  }
});
