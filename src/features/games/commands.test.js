"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { registerGameCommands } = require("./commands");
const { executeCommand } = require("../../core/command-registry");

registerGameCommands();

function withRandom(value, fn) {
  const original = Math.random;
  Math.random = () => value;
  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

test("trivia answers are scoped to the chat and correct answers clear only that chat", async () => {
  const original = Math.random;
  Math.random = () => 0;
  try {
    const question = await executeCommand("trivia", { platform: "whatsapp", chatId: "trivia-a", args: [] });
    assert.match(question, /TRIVIA/);
    const isolated = await executeCommand("answer", { platform: "whatsapp", chatId: "trivia-b", args: ["mercury"] });
    assert.match(isolated, /Pa gen kesyon aktif/);
    const blank = await executeCommand("answer", { platform: "whatsapp", chatId: "trivia-a", args: [] });
    assert.match(blank, /Itilizasyon/);
    const wrong = await executeCommand("answer", { platform: "whatsapp", chatId: "trivia-a", args: ["venus"] });
    assert.match(wrong, /Se pa bon repons/);
    const correct = await executeCommand("answer", { platform: "whatsapp", chatId: "trivia-a", args: ["Mercury"] });
    assert.match(correct, /Bon repons/);
    const cleared = await executeCommand("answer", { platform: "whatsapp", chatId: "trivia-a", args: ["mercury"] });
    assert.match(cleared, /Pa gen kesyon aktif/);
  } finally {
    Math.random = original;
  }
});

test("hangman validates guesses, rejects repeats and completes a word", async () => {
  const original = Math.random;
  Math.random = () => 0;
  try {
    const ctx = { platform: "whatsapp", chatId: "hangman-regression", args: [] };
    assert.match(await executeCommand("hangman", ctx), /HANGMAN/);
    assert.match(await executeCommand("hangman", { ...ctx, args: ["12"] }), /yon sèl lèt/);
    assert.match(await executeCommand("hangman", { ...ctx, args: ["x"] }), /HANGMAN/);
    assert.match(await executeCommand("hangman", { ...ctx, args: ["x"] }), /deja eseye/);
    for (const letter of ["n", "o", "v", "a", "r"]) {
      var result = await executeCommand("hangman", { ...ctx, args: [letter] });
    }
    assert.match(result, /Ou genyen/);
    assert.match(result, /novara/);
  } finally {
    Math.random = original;
  }
});

test("tic-tac-toe rejects invalid and occupied positions without corrupting the board", async () => {
  const original = Math.random;
  Math.random = () => 0;
  try {
    const ctx = { platform: "whatsapp", chatId: "ttt-regression", args: [] };
    assert.match(await executeCommand("tictactoe", ctx), /Tic-Tac-Toe kòmanse/);
    assert.match(await executeCommand("tictactoe", { ...ctx, args: ["0"] }), /pozisyon vid/);
    const firstMove = await executeCommand("tictactoe", { ...ctx, args: ["1"] });
    assert.match(firstMove, /X \\| O \\|  /);
    assert.match(await executeCommand("tictactoe", { ...ctx, args: ["2"] }), /pozisyon vid/);
  } finally {
    Math.random = original;
  }
});

test("game state is isolated between chats", async () => {
  const original = Math.random;
  Math.random = () => 0;
  try {
    const first = { platform: "whatsapp", chatId: "ttt-chat-one", args: [] };
    const second = { platform: "whatsapp", chatId: "ttt-chat-two", args: [] };
    await executeCommand("tictactoe", first);
    const response = await executeCommand("tictactoe", { ...second, args: ["1"] });
    assert.match(response, /Tic-Tac-Toe kòmanse/);
  } finally {
    Math.random = original;
  }
});
