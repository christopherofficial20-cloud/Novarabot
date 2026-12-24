"use strict";
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const net = require("node:net");
const { Pool } = require("pg");
const EXPECTED_TEST_HOST = "ep-weathered-hat-bl1k7mqo-pooler.c-17.us-east-1.aws.neon.tech";
const connectionString = process.env.NOVARA_TEST_DATABASE_URL;
if (!connectionString) throw new Error("NOVARA_TEST_DATABASE_URL secret is required.");
const parsed = new URL(connectionString);
if (parsed.hostname !== EXPECTED_TEST_HOST || parsed.pathname !== "/novara") throw new Error("Refusing to run: URL is not the dedicated novara-admin-code-integration-test Neon branch.");
if (!parsed.searchParams.has("sslmode")) parsed.searchParams.set("sslmode", "require");
process.env.DATABASE_URL = parsed.toString();
process.env.NOVARA_ACCESS_CODE_PEPPER = crypto.randomBytes(32).toString("hex");
process.env.WHATSAPP_SESSION_API_TOKEN = crypto.randomBytes(32).toString("hex");
process.env.NOVARA_DASHBOARD_TOKENS = "{}";
const manager = require("../src/platforms/whatsapp/session-manager");
manager.listSessions = async ownerId => [{ id: "http-api-test-session", ownerId, status: "inactive" }];
manager.listAllSessionSummaries = async () => [];
const database = require("../src/services/database");
const { startWhatsAppSessionApi } = require("../src/services/whatsapp-session-api");
const cleanupPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const createdIds = [];
async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.listen(0, "127.0.0.1", resolve).once("error", reject));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
async function request(base, route, { method = "GET", token, json } = {}) {
  const headers = {};
  if (token) headers.authorization = "Bearer " + token;
  if (json !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(base + route, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
  const raw = await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : {}; } catch { throw new Error("Expected JSON response from " + route); }
  return { status: response.status, data };
}
async function main() {
  const port = await freePort();
  process.env.PORT = String(port);
  const server = startWhatsAppSessionApi();
  await new Promise((resolve, reject) => {
    if (server.listening) return resolve();
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const base = "http://127.0.0.1:" + port;
  const adminToken = process.env.WHATSAPP_SESSION_API_TOKEN;
  const runTag = crypto.randomBytes(4).toString("hex");
  let requestId = null, passed = 0;
  const record = (name, condition) => { assert.ok(condition, name); passed++; process.stdout.write("PASS " + name + "\n"); };
  try {
    let r = await request(base, "/health");
    record("HTTP health endpoint", r.status === 200 && r.data.ok === true);
    r = await request(base, "/api/admin/summary");
    record("admin endpoint rejects unauthenticated caller", r.status === 401);
    r = await request(base, "/api/access-requests", { method: "POST", json: { displayName: "A", phoneNumber: "bad-number" } });
    record("invalid registration input rejected", r.status === 400);
    r = await request(base, "/api/access-requests", { method: "POST", json: { displayName: "NOVARA HTTP Test " + runTag, phoneNumber: "+509" + String(30000000 + Math.floor(Math.random() * 69999999)) } });
    record("user submits access request", r.status === 201 && r.data.request?.status === "pending" && !!r.data.request?.id);
    requestId = r.data.request.id; createdIds.push(requestId);
    r = await request(base, "/api/admin/access-requests");
    record("admin request list requires authentication", r.status === 401);
    r = await request(base, "/api/admin/access-requests", { token: adminToken });
    record("admin can view pending request", r.status === 200 && r.data.requests.some(item => item.id === requestId));
    r = await request(base, "/api/admin/access-requests/" + requestId + "/approve", { method: "POST", token: adminToken, json: {} });
    record("approval blocked before code verification", r.status === 409);
    r = await request(base, "/api/admin/access-requests/" + requestId + "/issue-code", { method: "POST", token: adminToken, json: {} });
    record("admin issues one-time five-digit code", r.status === 200 && /^\d{5}$/.test(r.data.code));
    let code = r.data.code;
    r = await request(base, "/api/access-requests/" + requestId + "/verify", { method: "POST", json: { code: "123" } });
    record("malformed code rejected", r.status === 400);
    for (let attempt = 1; attempt <= 5; attempt++) {
      r = await request(base, "/api/access-requests/" + requestId + "/verify", { method: "POST", json: { code: code === "00000" ? "99999" : "00000" } });
      record("wrong code attempt " + attempt + " rejected", r.status === 400);
    }
    let dbRow = await cleanupPool.query("SELECT status, verification_attempts FROM public.whatsapp_access_requests WHERE id = $1", [requestId]);
    record("five failed attempts expire code", dbRow.rows[0]?.status === "expired" && dbRow.rows[0]?.verification_attempts === 5);
    r = await request(base, "/api/admin/access-requests/" + requestId + "/issue-code", { method: "POST", token: adminToken, json: {} });
    record("admin can reissue after expiry", r.status === 200 && /^\d{5}$/.test(r.data.code));
    code = r.data.code;
    await cleanupPool.query("UPDATE public.whatsapp_access_requests SET verification_expires_at = now() - interval '1 second' WHERE id = $1", [requestId]);
    r = await request(base, "/api/access-requests/" + requestId + "/verify", { method: "POST", json: { code } });
    record("time-expired code is rejected", r.status === 400);
    dbRow = await cleanupPool.query("SELECT status FROM public.whatsapp_access_requests WHERE id = $1", [requestId]);
    record("time-expired code marks request expired", dbRow.rows[0]?.status === "expired");
    r = await request(base, "/api/admin/access-requests/" + requestId + "/issue-code", { method: "POST", token: adminToken, json: {} });
    record("admin can reissue time-expired code", r.status === 200 && /^\\d{5}$/.test(r.data.code));
    code = r.data.code;
    r = await request(base, "/api/access-requests/" + requestId + "/verify", { method: "POST", json: { code } });
    record("valid five-digit code verifies user", r.status === 200 && r.data.status === "verified");
    r = await request(base, "/api/access-requests/" + requestId + "/verify", { method: "POST", json: { code } });
    record("verified code cannot be reused", r.status === 400);
    r = await request(base, "/api/admin/access-requests/" + requestId + "/approve", { method: "POST", token: adminToken, json: {} });
    record("admin approves verified request", r.status === 200 && r.data.user?.status === "approved" && !!r.data.accessToken);
    const privateToken = r.data.accessToken;
    record("private token has high entropy", typeof privateToken === "string" && privateToken.length >= 40);
    dbRow = await cleanupPool.query("SELECT status, owner_id, access_token_hash FROM public.whatsapp_access_requests WHERE id = $1", [requestId]);
    const expectedHash = crypto.createHash("sha256").update(privateToken).digest("hex");
    record("database stores token hash, not plaintext", dbRow.rows[0]?.status === "approved" && !!dbRow.rows[0]?.owner_id && dbRow.rows[0]?.access_token_hash === expectedHash);
    r = await request(base, "/api/whatsapp/sessions");
    record("private endpoint rejects missing token", r.status === 401);
    r = await request(base, "/api/whatsapp/sessions", { token: "invalid-token" });
    record("private endpoint rejects invalid token", r.status === 401);
    r = await request(base, "/api/whatsapp/sessions", { token: privateToken });
    record("issued token authenticates approved owner", r.status === 200 && r.data.sessions?.[0]?.ownerId === dbRow.rows[0].owner_id);
    r = await request(base, "/api/admin/summary", { token: adminToken });
    record("admin summary reflects approved user", r.status === 200 && Number(r.data.summary.approvedUsers) >= 1);
    r = await request(base, "/api/admin/access-requests/" + requestId + "/approve", { method: "POST", token: adminToken, json: {} });
    record("second approval is rejected", r.status === 409);
    process.stdout.write("\nHTTP integration result: " + passed + " assertions passed.\n");
  } finally {
    try {
      if (createdIds.length) await cleanupPool.query("DELETE FROM public.whatsapp_access_requests WHERE id = ANY($1::uuid[])", [createdIds]);
    } finally {
      await cleanupPool.end();
      await new Promise(resolve => server.close(resolve));
      await database.closeDatabase();
    }
  }
}
main().catch(error => { process.stderr.write("HTTP integration test failed: " + (error?.stack || error) + "\n"); process.exitCode = 1; });
