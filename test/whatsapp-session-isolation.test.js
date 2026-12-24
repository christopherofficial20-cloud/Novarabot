"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

test("WhatsApp session API isolates list, detail, pairing, disconnect and delete by owner", async t => {
  const databasePath = require.resolve("../src/services/database");
  const managerPath = require.resolve("../src/platforms/whatsapp/session-manager");
  const apiPath = require.resolve("../src/services/whatsapp-session-api");
  const previousEnv = {
    PORT: process.env.PORT,
    NOVARA_DASHBOARD_TOKENS: process.env.NOVARA_DASHBOARD_TOKENS,
    WHATSAPP_SESSION_API_TOKEN: process.env.WHATSAPP_SESSION_API_TOKEN
  };
  const userAToken = "owner-a-test-token";
  const userBToken = "owner-b-test-token";
  const ownerByHash = new Map([
    [crypto.createHash("sha256").update(userAToken).digest("hex"), "owner_a"],
    [crypto.createHash("sha256").update(userBToken).digest("hex"), "owner_b"]
  ]);
  const sessionA = "11111111-1111-4111-8111-111111111111";
  const sessionB = "22222222-2222-4222-8222-222222222222";
  const rows = [
    { id: sessionA, ownerId: "owner_a", status: "connected" },
    { id: sessionB, ownerId: "owner_b", status: "connected" }
  ];
  const actions = [];
  process.env.PORT = "0";
  process.env.NOVARA_DASHBOARD_TOKENS = "{}";
  delete process.env.WHATSAPP_SESSION_API_TOKEN;

  const database = {
    async findWhatsAppOwnerByAccessTokenHash(hash) {
      return ownerByHash.get(hash) || null;
    }
  };
  const manager = {
    async listSessions(ownerId) {
      return rows.filter(row => row.ownerId === ownerId).map(({ id, status }) => ({ id, status }));
    },
    async getSession(id, ownerId) {
      const row = rows.find(item => item.id === id && item.ownerId === ownerId);
      return row ? { id: row.id, status: row.status } : null;
    },
    async requestPairingCode(id, ownerId) {
      actions.push({ action: "pair", id, ownerId });
      const row = rows.find(item => item.id === id && item.ownerId === ownerId);
      if (!row) throw new Error("Session not found.");
      return { id, status: "waiting_for_pairing" };
    },
    async disconnectSession(id, ownerId) {
      const row = rows.find(item => item.id === id && item.ownerId === ownerId);
      if (!row) return false;
      actions.push({ action: "disconnect", id, ownerId });
      row.status = "disconnected";
      return true;
    },
    async deleteSession(id, ownerId) {
      const index = rows.findIndex(item => item.id === id && item.ownerId === ownerId);
      if (index < 0) return false;
      actions.push({ action: "delete", id, ownerId });
      rows.splice(index, 1);
      return true;
    }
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
  const call = async (path, token, method = "GET", body) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        Authorization: "Bearer " + token,
        ...(body ? { "Content-Type": "application/json" } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: response.status, data: await response.json() };
  };

  assert.deepEqual((await call("/api/whatsapp/sessions", userAToken)).data.sessions.map(row => row.id), [sessionA]);
  assert.deepEqual((await call("/api/whatsapp/sessions", userBToken)).data.sessions.map(row => row.id), [sessionB]);

  for (const [token, foreignId] of [[userAToken, sessionB], [userBToken, sessionA]]) {
    const path = "/api/whatsapp/sessions/" + foreignId;
    assert.equal((await call(path, token)).status, 404, "foreign session details must be hidden");
    assert.equal((await call(path + "/pairing-code", token, "POST", { phoneNumber: "50937000000" })).status, 404,
      "foreign pairing attempts must be rejected before touching the socket");
    assert.equal((await call(path + "/disconnect", token, "POST", {})).status, 404,
      "foreign sessions must not be disconnectable");
    assert.equal((await call(path + "/delete", token, "POST", {})).status, 404,
      "foreign sessions must not be deletable");
  }

  assert.deepEqual(actions, [], "no cross-owner socket action may be invoked");
  assert.equal(rows.length, 2, "both owners' sessions must remain intact");
  assert.equal(rows[0].status, "connected");
  assert.equal(rows[1].status, "connected");

  assert.equal((await call("/api/whatsapp/sessions/" + sessionA, userAToken)).status, 200);
  assert.equal((await call("/api/whatsapp/sessions/" + sessionB, userBToken)).status, 200);
});
