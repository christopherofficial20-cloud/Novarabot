"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("WhatsApp dashboard inline JavaScript parses", () => {
  const dashboard = fs.readFileSync(require.resolve("../dashboard/whatsapp/index.html"), "utf8");
  const client = fs.readFileSync(require.resolve("../client/index.html"), "utf8");
  assert.equal(client, dashboard, "portable client must stay in sync with the hosted dashboard");
  for (const html of [dashboard, client]) {
    const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
    assert.ok(scripts.length > 0, "expected an inline dashboard script");
    const inline = scripts.map(match => match[1]).filter(source => source.trim()).at(-1);
    assert.ok(inline, "expected non-empty inline dashboard JavaScript");
    assert.doesNotThrow(() => new vm.Script(inline));
    assert.match(html, /Disconnect — preserve data/);
    assert.match(html, /\/disconnect/);
    assert.match(html, /Delete session permanently/);
    assert.match(html, /\/delete/);
    assert.match(html, /Type DELETE to confirm permanent removal/);
    assert.doesNotMatch(html, /Disconnect & delete/);
  }
});
