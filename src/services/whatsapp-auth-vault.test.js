"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getEncryptionKey,
  encryptText,
  decryptText,
  authFileName
} = require("./whatsapp-auth-vault");

test("encrypts and decrypts auth JSON with AES-256-GCM", () => {
  const key = Buffer.alloc(32, 7);
  const plaintext = JSON.stringify({ registered: true, bytes: Buffer.from("session-key") });
  const encrypted = encryptText(plaintext, key);
  assert.notEqual(encrypted.ciphertext.toString("utf8"), plaintext);
  assert.equal(decryptText(encrypted, key), plaintext);
});

test("rejects modified ciphertext", () => {
  const key = Buffer.alloc(32, 3);
  const encrypted = encryptText("secret", key);
  encrypted.ciphertext[0] ^= 1;
  assert.throws(() => decryptText(encrypted, key));
});

test("requires a 32-byte base64 encryption key", () => {
  assert.throws(() => getEncryptionKey("not-a-valid-key"), /32-byte key/);
  assert.equal(getEncryptionKey(Buffer.alloc(32, 9).toString("base64")).length, 32);
});

test("uses Baileys-compatible auth file names", () => {
  assert.equal(authFileName("session", "abc:def/ghi"), "session-abc-def__ghi.json");
});
