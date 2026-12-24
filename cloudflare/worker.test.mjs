import test from "node:test";
import assert from "node:assert/strict";
import worker, { handleRequest, runHeartbeat } from "./worker.mjs";

const env = { RAILWAY_ORIGIN: "https://novarabot-production.up.railway.app" };

test("edge health endpoint does not call Railway", async () => {
  let called = false;
  const response = await handleRequest(
    new Request("https://novara.example/_edge/health"),
    env,
    async () => { called = true; }
  );
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    service: "novara-edge-gateway",
    upstream: "railway"
  });
  assert.equal(called, false);
});

test("rejects an unconfigured upstream", async () => {
  const response = await handleRequest(new Request("https://novara.example/health"), {});
  assert.equal(response.status, 503);
});

test("proxies path, query, auth and request body without caching", async () => {
  let forwarded;
  const request = new Request("https://novara.example/api/whatsapp/sessions?limit=2", {
    method: "POST",
    headers: { authorization: "Bearer test-token", "content-type": "application/json" },
    body: JSON.stringify({ label: "primary" })
  });

  const response = await handleRequest(request, env, async upstreamRequest => {
    forwarded = upstreamRequest;
    return new Response(JSON.stringify({ ok: true }), {
      status: 201,
      headers: { "content-type": "application/json" }
    });
  });

  assert.equal(new URL(forwarded.url).href, "https://novarabot-production.up.railway.app/api/whatsapp/sessions?limit=2");
  assert.equal(forwarded.headers.get("authorization"), "Bearer test-token");
  assert.equal(forwarded.headers.get("x-forwarded-host"), "novara.example");
  assert.equal(forwarded.headers.get("x-forwarded-proto"), "https");
  assert.equal(forwarded.headers.get("x-novara-edge"), "cloudflare");
  assert.deepEqual(await forwarded.json(), { label: "primary" });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-novara-edge"), "cloudflare");
});

test("rewrites Railway redirects to remain on the edge hostname", async () => {
  const response = await handleRequest(
    new Request("https://novara.example/dashboard"),
    env,
    async () => new Response(null, {
      status: 302,
      headers: { location: "https://novarabot-production.up.railway.app/login?next=%2Fdashboard" }
    })
  );
  assert.equal(response.headers.get("location"), "https://novara.example/login?next=%2Fdashboard");
});

test("blocks unsupported methods", async () => {
  const response = await handleRequest({
    url: "https://novara.example/health",
    method: "TRACE",
    headers: new Headers()
  }, env);
  assert.equal(response.status, 405);
});

test("preserves the five-minute Railway heartbeat behavior", async () => {
  const events = [];
  const logger = {
    log: value => events.push(JSON.parse(value)),
    error: value => events.push(JSON.parse(value))
  };
  let calledUrl;
  await runHeartbeat(
    env,
    async url => {
      calledUrl = String(url);
      return new Response("ok", { status: 200 });
    },
    logger,
    123456
  );
  assert.equal(calledUrl, "https://novarabot-production.up.railway.app/health");
  assert.equal(events.length, 1);
  assert.equal(events[0].event, "novara_heartbeat");
  assert.equal(events[0].ok, true);
  assert.equal(events[0].scheduled_time, 123456);
});

test("Worker stores minimal request metadata in R2 without sensitive request data", async () => {
  const stored = [];
  const pending = [];
  const response = await worker.fetch(
    new Request("https://novara.example/_edge/health?token=should-not-be-stored", {
      headers: { authorization: "Bearer do-not-store" }
    }),
    {
      ...env,
      NOVARA_LOGS: {
        put: async (key, value, options) => stored.push({ key, value: JSON.parse(value), options })
      }
    },
    { waitUntil: promise => pending.push(promise) }
  );
  await Promise.all(pending);
  assert.equal(response.status, 200);
  assert.equal(stored.length, 1);
  assert.match(stored[0].key, /^logs\/\d{4}\/\d{2}\/\d{2}\//);
  assert.equal(stored[0].value.event, "novara_http_request");
  assert.equal(stored[0].value.method, "GET");
  assert.equal(stored[0].value.status, 200);
  assert.equal(JSON.stringify(stored[0].value).includes("should-not-be-stored"), false);
  assert.equal(JSON.stringify(stored[0].value).includes("do-not-store"), false);
});

test("does not fail requests when R2 binding is unavailable", async () => {
  const pending = [];
  const response = await worker.fetch(
    new Request("https://novara.example/_edge/health"),
    env,
    { waitUntil: promise => pending.push(promise) }
  );
  await Promise.all(pending);
  assert.equal(response.status, 200);
});
