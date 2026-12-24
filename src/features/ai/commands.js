"use strict";

const MAX_PROMPT_LENGTH = 4000;
const DEFAULT_ENDPOINT = "https://api.openai.com/v1/chat/completions";

function getEndpoint(value) {
  const raw = value || DEFAULT_ENDPOINT;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) return null;
    return url.toString();
  } catch {
    return null;
  }
}

async function askAI(ctx, deps = {}) {
  const args = Array.isArray(ctx?.args) ? ctx.args : (ctx?.text ? [ctx.text] : []);
  const prompt = String(args.join(" ")).trim();
  if (!prompt) return "Itilizasyon: .ai ekri kesyon ou a";
  if (prompt.length > MAX_PROMPT_LENGTH) return "Kesyon an twò long. Limit la se 4000 karaktè.";

  const env = deps.env || process.env;
  const apiKey = env.OPENAI_API_KEY || env.AI_API_KEY;
  const endpoint = getEndpoint(env.OPENAI_API_URL || env.AI_API_URL);
  const model = String(env.OPENAI_MODEL || env.AI_MODEL || "gpt-4o-mini").trim();
  if (!apiKey || !endpoint || !model) {
    return "Kòmand .ai poko aktive. Administratè a dwe konfigire OPENAI_API_KEY ak OPENAI_MODEL nan Railway.";
  }

  const fetchImpl = deps.fetchImpl || fetch;
  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        authorization: "Bearer " + apiKey,
        "content-type": "application/json",
        accept: "application/json"
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        max_tokens: 700,
        temperature: 0.7
      }),
      signal: AbortSignal.timeout(30000)
    });
  } catch {
    return "Mwen pa rive konekte ak sèvis AI a. Eseye ankò pita.";
  }

  if (!response.ok) return "Sèvis AI a pa disponib kounye a. Verifye konfigirasyon API a.";
  let payload;
  try {
    payload = await response.json();
  } catch {
    return "Sèvis AI a voye yon repons ki pa valab.";
  }
  const answer = payload?.choices?.[0]?.message?.content;
  if (typeof answer !== "string" || !answer.trim()) {
    return "Mwen pa jwenn repons nan men sèvis AI a.";
  }
  return answer.trim().slice(0, 3500);
}

function registerAICommands(registerCommand) {
  const command = {
    description: "Poze NOVARA AI yon kesyon.",
    platforms: ["whatsapp", "discord"],
    execute: ctx => askAI(ctx)
  };
  registerCommand({ name: "ai", ...command });
  registerCommand({ name: "chatbot", ...command });
}

module.exports = { askAI, getEndpoint, registerAICommands, MAX_PROMPT_LENGTH };
