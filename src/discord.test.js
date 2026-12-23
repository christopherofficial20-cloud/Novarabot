const test = require("node:test");
const assert = require("node:assert/strict");
const { isStaff, ticketOwnerId, isTicket } = require("./discord");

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
