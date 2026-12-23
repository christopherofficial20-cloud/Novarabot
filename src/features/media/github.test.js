"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { parseGithubTarget, fetchGithubInfo } = require("./github");

test("accepts GitHub usernames and owner/repository targets", () => {
  assert.deepEqual(parseGithubTarget("octocat"), { kind:"user", path:"/users/octocat" });
  assert.deepEqual(parseGithubTarget("octocat/Hello-World"), { kind:"repo", path:"/repos/octocat/Hello-World" });
  assert.equal(parseGithubTarget("https://evil.example/octocat"), null);
  assert.equal(parseGithubTarget("../secrets"), null);
});

test("formats a public GitHub profile using the GitHub API", async () => {
  const result = await fetchGithubInfo("octocat", {
    fetchImpl:async (url, options) => {
      assert.equal(url, "https://api.github.com/users/octocat");
      assert.equal(options.headers["user-agent"], "NOVARA-Bot");
      return { ok:true, status:200, json:async () => ({
        login:"octocat", name:"The Octocat", bio:"GitHub mascot",
        public_repos:8, followers:100, html_url:"https://github.com/octocat"
      }) };
    }
  });
  assert.match(result, /The Octocat/);
  assert.match(result, /Repositories piblik: 8/);
  assert.match(result, /https:\/\/github.com\/octocat/);
});

test("formats repository details and handles not-found responses", async () => {
  const result = await fetchGithubInfo("octocat/Hello-World", {
    fetchImpl:async () => ({ ok:true, status:200, json:async () => ({
      full_name:"octocat/Hello-World", description:"A demo", stargazers_count:12,
      forks_count:3, language:"JavaScript", html_url:"https://github.com/octocat/Hello-World"
    }) })
  });
  assert.match(result, /Stars: 12/);
  await assert.rejects(
    fetchGithubInfo("unknown-user", { fetchImpl:async () => ({ ok:false, status:404 }) }),
    /Mwen pa jwenn/
  );
});
