"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { askAI, getEndpoint } = require("./commands");

test("accepts only HTTPS API endpoints", () => {
  assert.equal(getEndpoint("http://example.com"), null);
  assert.equal(getEndpoint("https://example.com/v1/chat/completions"), "https://example.com/v1/chat/completions");
});

test("asks for a prompt", async () => {
  assert.match(await askAI({ args: [] }, { env: {} }), /Itilizasyon/);
});

test("requires API configuration without making a request", async () => {
  let called = false;
  const result = await askAI({ args: ["Bonjou"] }, {
    env: {},
    fetchImpl: async () => { called = true; }
  });
  assert.match(result, /poko aktive/);
  assert.equal(called, false);
});

test("sends prompt to configured chat completion API", async () => {
  let request;
  const result = await askAI({ args: ["Ki sa", "NOVARA ye?"] }, {
    env: {
      OPENAI_API_KEY: "test-key",
      OPENAI_MODEL: "test-model",
      OPENAI_API_URL: "https://api.example.com/v1/chat/completions"
    },
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ choices: [{ message: { content: "NOVARA se yon platfòm." } }] }) };
    }
  });
  assert.equal(result, "NOVARA se yon platfòm.");
  assert.equal(request.url, "https://api.example.com/v1/chat/completions");
  assert.equal(request.options.headers.authorization, "Bearer test-key");
  assert.equal(JSON.parse(request.options.body).messages[0].content, "Ki sa NOVARA ye?");
});

test("handles provider errors without exposing secrets", async () => {
  const result = await askAI({ args: ["Bonjou"] }, {
    env: { OPENAI_API_KEY: "secret", OPENAI_MODEL: "test", OPENAI_API_URL: "https://api.example.com/chat" },
    fetchImpl: async () => ({ ok: false })
  });
  assert.match(result, /pa disponib/);
  assert.doesNotMatch(result, /secret/);
});
