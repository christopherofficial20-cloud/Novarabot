const test = require("node:test");
const assert = require("node:assert/strict");
const { isStaff, isAuthorizedAdmin, ticketOwnerId, isTicket, formatUptime } = require("./discord");
const { PermissionFlagsBits } = require("discord.js");

test("staff authorization supports discord.js cached roles", () => {
  process.env.SUPPORT_STAFF_ROLE_ID = "staff-role";
  assert.equal(isStaff({ member: { roles: { cache: { has: id => id === "staff-role" } } } }), true);
  assert.equal(isStaff({ member: { roles: { cache: { has: () => false } } } }), false);
});

test("staff authorization supports raw Discord role ID arrays", () => {
  process.env.SUPPORT_STAFF_ROLE_ID = "staff-role";
  assert.equal(isStaff({ member: { roles: ["member-role", "staff-role"] } }), true);
  assert.equal(isStaff({ member: { roles: ["member-role"] } }), false);
});

test("staff authorization fails closed when role configuration is missing", () => {
  delete process.env.SUPPORT_STAFF_ROLE_ID;
  assert.equal(isStaff({ member: { roles: ["staff-role"] } }), false);
});

test("status authorization accepts only configured owner, server administrators, or support staff", () => {
  process.env.OWNER_DISCORD_ID = "owner-123";
  process.env.SUPPORT_STAFF_ROLE_ID = "staff-role";
  assert.equal(isAuthorizedAdmin({ user: { id: "owner-123" } }), true);
  assert.equal(isAuthorizedAdmin({ user: { id: "other" }, memberPermissions: { has: p => p === PermissionFlagsBits.Administrator } }), true);
  assert.equal(isAuthorizedAdmin({ user: { id: "staff" }, member: { roles: ["staff-role"] } }), true);
  assert.equal(isAuthorizedAdmin({ user: { id: "member" }, member: { roles: ["member-role"] }, memberPermissions: { has: () => false } }), false);
  delete process.env.OWNER_DISCORD_ID;
});

test("ticket metadata identifies only valid ticket owners", () => {
  assert.equal(ticketOwnerId({ topic: "novara-ticket:123456:open" }), "123456");
  assert.equal(ticketOwnerId({ topic: "not-a-ticket" }), null);
  assert.equal(ticketOwnerId({ topic: "novara-ticket:invalid:open" }), null);
});

test("ticket detection requires the NOVARA ticket topic prefix", () => {
  assert.equal(isTicket({ topic: "novara-ticket:123456:open" }), true);
  assert.equal(isTicket({ topic: "general discussion" }), false);
  assert.equal(isTicket(null), false);
});

test("uptime formatting is stable for short and long runtimes", () => {
  assert.equal(formatUptime(0), "0s");
  assert.equal(formatUptime(65000), "1m 5s");
  assert.equal(formatUptime(90061000), "1d 1h 1m 1s");
});
