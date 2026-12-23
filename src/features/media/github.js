"use strict";

const API = "https://api.github.com";

function parseGithubTarget(value) {
  const input = String(value || "").trim().replace(/^@/, "");
  if (/^[A-Za-z0-9-]{1,39}$/.test(input) && !input.startsWith("-") && !input.endsWith("-")) {
    return { kind:"user", path:"/users/" + encodeURIComponent(input) };
  }
  const repo = input.match(/^([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})$/);
  if (repo && !repo[1].startsWith(".") && !repo[2].startsWith(".")) {
    return { kind:"repo", path:"/repos/" + encodeURIComponent(repo[1]) + "/" + encodeURIComponent(repo[2]) };
  }
  return null;
}

async function fetchGithubInfo(value, { fetchImpl = fetch } = {}) {
  const target = parseGithubTarget(value);
  if (!target) throw new Error("Itilizasyon: .github username oswa .github owner/repository");
  const response = await fetchImpl(API + target.path, {
    headers:{ accept:"application/vnd.github+json", "user-agent":"NOVARA-Bot" },
    signal:AbortSignal.timeout(12000)
  });
  if (response.status === 404) throw new Error("Mwen pa jwenn pwofil oswa repository sa a sou GitHub.");
  if (!response.ok) throw new Error("GitHub pa disponib kounye a. Eseye ankò pita.");
  const data = await response.json();
  if (target.kind === "user") {
    return [
      "🐙 *GITHUB PROFILE*",
      "Non: " + String(data.name || data.login || "Pa disponib").slice(0,100),
      "Username: @" + String(data.login || "").slice(0,39),
      "Bio: " + String(data.bio || "Pa gen bio").slice(0,240),
      "Repositories piblik: " + Number(data.public_repos || 0),
      "Followers: " + Number(data.followers || 0),
      "URL: " + String(data.html_url || "")
    ].join("\n");
  }
  return [
    "🐙 *GITHUB REPOSITORY*",
    "Non: " + String(data.full_name || "").slice(0,180),
    "Deskripsyon: " + String(data.description || "Pa gen deskripsyon").slice(0,240),
    "Stars: " + Number(data.stargazers_count || 0),
    "Forks: " + Number(data.forks_count || 0),
    "Lang: " + String(data.language || "Pa presize").slice(0,60),
    "URL: " + String(data.html_url || "")
  ].join("\n");
}

function registerGithubCommand(registerCommand) {
  registerCommand({
    name:"github",
    description:"Chèche enfòmasyon piblik sou yon pwofil oswa repository GitHub.",
    execute:ctx => fetchGithubInfo((ctx.args || []).join(" "))
  });
}

module.exports = { API, parseGithubTarget, fetchGithubInfo, registerGithubCommand };
