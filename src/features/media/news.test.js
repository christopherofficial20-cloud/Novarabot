"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { SOURCES, safePublisherUrl, parseRssItems, discoverFeedUrl, fetchNews } = require("./news");

function response(text, status = 200) {
  return { ok:status >= 200 && status < 300, status, headers:{ get:()=>null }, text:async()=>text };
}

test("publisher URLs must stay HTTPS on the exact approved host", () => {
  assert.equal(safePublisherUrl("https://www.france24.com/fr/rss","www.france24.com").hostname,"www.france24.com");
  assert.equal(safePublisherUrl("http://www.france24.com/rss","www.france24.com"),null);
  assert.equal(safePublisherUrl("https://evil.example/rss","www.france24.com"),null);
  assert.equal(safePublisherUrl("https://www.france24.com.evil.example/rss","www.france24.com"),null);
  assert.equal(safePublisherUrl("https://user@www.france24.com/rss","www.france24.com"),null);
});

test("RSS parsing accepts only article links on the publisher's own host", () => {
  const source = SOURCES[0];
  const xml = '<rss><channel><item><title>Haiti &amp; news</title><link>https://www.france24.com/fr/article</link><description><![CDATA[Latest update]]></description></item><item><title>Bad link</title><link>https://evil.example/</link></item></channel></rss>';
  const items = parseRssItems(xml,source);
  assert.equal(items.length,1);
  assert.equal(items[0].title,"Haiti & news");
  assert.equal(items[0].description,"Latest update");
});

test("RSS auto-discovery rejects feeds hosted outside the approved publisher", () => {
  const source = SOURCES.find(item=>item.name==="Radio Télé Tout Moun");
  const good = '<link rel="alternate" type="application/rss+xml" href="/feed.xml">';
  const bad = '<link rel="alternate" type="application/rss+xml" href="https://evil.example/feed.xml">';
  assert.equal(discoverFeedUrl(good,source,source.homepage),"https://www.radiotoutmoun.com/feed.xml");
  assert.equal(discoverFeedUrl(bad,source,source.homepage),null);
});

test("fetchNews reads publisher feeds and reports sites without public RSS", async () => {
  const fetchImpl = async input => {
    const url = new URL(input);
    if (url.hostname === "www.radiotoutmoun.com" && url.pathname === "/") {
      return response('<html><link rel="alternate" type="application/rss+xml" href="/feed.xml"></html>');
    }
    if (url.hostname === "www.rtnh.ht") return response("<html><title>TNH</title></html>");
    return response('<rss><channel><item><title>Haiti public update</title><link>https://' + url.hostname + '/article</link><description>Public report from Haiti</description><pubDate>Wed, 24 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>');
  };
  const result = await fetchNews({ fetchImpl, query:"Haiti", limit:5 });
  assert.ok(result.items.length >= 3);
  assert.ok(result.items.some(item=>item.source.includes("France 24")));
  assert.ok(result.unavailable.some(item=>item.includes("TNH")));
});
