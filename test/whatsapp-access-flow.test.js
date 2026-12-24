"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

test("admin five-digit access flow verifies before approval and isolates user tokens", async t => {
  const databasePath = require.resolve("../src/services/database");
  const managerPath = require.resolve("../src/platforms/whatsapp/session-manager");
  const apiPath = require.resolve("../src/services/whatsapp-session-api");
  const previousEnv = {
    PORT: process.env.PORT,
    NOVARA_ACCESS_CODE_PEPPER: process.env.NOVARA_ACCESS_CODE_PEPPER,
    WHATSAPP_SESSION_API_TOKEN: process.env.WHATSAPP_SESSION_API_TOKEN,
    NOVARA_DASHBOARD_TOKENS: process.env.NOVARA_DASHBOARD_TOKENS
  };
  const requests = new Map();
  const owners = new Map();
  const pepper = "test-only-pepper-with-at-least-32-characters";
  const adminToken = "test-admin-token";
  process.env.PORT = "0";
  process.env.NOVARA_ACCESS_CODE_PEPPER = pepper;
  process.env.WHATSAPP_SESSION_API_TOKEN = adminToken;
  process.env.NOVARA_DASHBOARD_TOKENS = "{}";

  const database = {
    async createWhatsAppAccessRequest({ displayName, phoneE164 }) {
      const row = { id: crypto.randomUUID(), displayName, phoneE164, status: "pending", createdAt: new Date().toISOString(), attempts: 0 };
      requests.set(row.id, row);
      return row;
    },
    async issueWhatsAppAccessCode(id, codeHash, expiresAt) {
      const row = requests.get(id);
      if (!row || !["pending", "code_issued", "expired"].includes(row.status)) return null;
      Object.assign(row, { status: "code_issued", codeHash, expiresAt, attempts: 0 });
      return { id, phoneE164: row.phoneE164, status: row.status, verificationExpiresAt: expiresAt };
    },
    async verifyWhatsAppAccessCode(id, codeHash) {
      const row = requests.get(id);
      if (!row || row.status !== "code_issued" || row.expiresAt <= new Date().toISOString() || row.attempts >= 5) return null;
      if (row.codeHash !== codeHash) {
        row.attempts += 1;
        if (row.attempts >= 5) row.status = "expired";
        return null;
      }
      row.status = "verified";
      return { id, phoneE164: row.phoneE164, status: row.status };
    },
    async approveWhatsAppAccessRequest({ id, ownerId, accessTokenHash }) {
      const row = requests.get(id);
      if (!row || row.status !== "verified") return null;
      Object.assign(row, { status: "approved", ownerId, accessTokenHash });
      owners.set(accessTokenHash, ownerId);
      return { id, displayName: row.displayName, phoneE164: row.phoneE164, ownerId, status: row.status };
    },
    async findWhatsAppOwnerByAccessTokenHash(hash) { return owners.get(hash) || null; },
    async getWhatsAppAdminSummary() { return { totalUsers: 1, pendingRequests: 0, awaitingVerification: 0, awaitingApproval: 0, approvedUsers: 1, rejectedRequests: 0 }; },
    async listWhatsAppAccessRequests() { return [...requests.values()]; },
    async rejectWhatsAppAccessRequest() { return null; }
  };
  const manager = {
    async listSessions(ownerId) { return [{ id: "session-" + ownerId, ownerId }]; },
    async listAllSessionSummaries() { return []; }
  };
  require.cache[databasePath] = { id: databasePath, filename: databasePath, loaded: true, exports: database };
  require.cache[managerPath] = { id: managerPath, filename: managerPath, loaded: true, exports: manager };
  delete require.cache[apiPath];

  const { startWhatsAppSessionApi } = require(apiPath);
  const server = startWhatsAppSessionApi();
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    delete require.cache[apiPath];
    delete require.cache[databasePath];
    delete require.cache[managerPath];
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  await new Promise(resolve => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const call = async (path, { token, method = "GET", body } = {}) => {
    const response = await fetch(base + path, {
      method,
      headers: { ...(token ? { Authorization: "Bearer " + token } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: response.status, data: await response.json() };
  };

  const submitted = await call("/api/access-requests", { method: "POST", body: { displayName: "Test User", phoneNumber: "+50937000000" } });
  assert.equal(submitted.status, 201);
  const id = submitted.data.request.id;
  assert.equal((await call("/api/admin/summary")).status, 401);
  assert.equal((await call("/api/admin/access-requests/" + id + "/approve", { token: adminToken, method: "POST", body: {} })).status, 409);

  const issued = await call("/api/admin/access-requests/" + id + "/issue-code", { token: adminToken, method: "POST", body: {} });
  assert.equal(issued.status, 200);
  assert.match(issued.data.code, /^\d{5}$/);
  const invalid = await call("/api/access-requests/" + id + "/verify", { method: "POST", body: { code: "abcde" } });
  assert.equal(invalid.status, 400);
  const wrong = issued.data.code === "00000" ? "00001" : "00000";
  for (let attempt = 0; attempt < 5; attempt++) {
    const wrongCode = await call("/api/access-requests/" + id + "/verify", { method: "POST", body: { code: wrong } });
    assert.equal(wrongCode.status, 400);
  }
  assert.equal(requests.get(id).status, "expired");
  const reissued = await call("/api/admin/access-requests/" + id + "/issue-code", { token: adminToken, method: "POST", body: {} });
  assert.equal(reissued.status, 200);
  assert.match(reissued.data.code, /^\\d{5}$/);

  const verified = await call("/api/access-requests/" + id + "/verify", { method: "POST", body: { code: reissued.data.code } });
  assert.equal(verified.status, 200);
  assert.equal(verified.data.status, "verified");
  const approved = await call("/api/admin/access-requests/" + id + "/approve", { token: adminToken, method: "POST", body: {} });
  assert.equal(approved.status, 200);
  assert.ok(approved.data.accessToken);
  assert.equal((await call("/api/whatsapp/sessions", { token: approved.data.accessToken })).status, 200);
  assert.equal((await call("/api/whatsapp/sessions", { token: "not-a-user-token" })).status, 401);
});
