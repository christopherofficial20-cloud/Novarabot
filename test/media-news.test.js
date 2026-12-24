"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { decodeEntities, parseRssItems, fetchNews, SOURCES } = require("../src/features/media/news");

function response(text) {
  return { ok:true, status:200, headers:{ get:()=>null }, text:async()=>text };
}

test("decodes RSS text and removes embedded markup", () => {
  assert.equal(decodeEntities("<![CDATA[World &amp; News <b>today</b>]]>"), "World & News today");
});

test("parses safe publisher HTTPS links and ignores unsafe links", () => {
  const source = SOURCES.find(item => item.name.includes("France 24"));
  const xml = `<rss><channel>
    <item><title>World &amp; Haiti</title><description><![CDATA[Latest <b>update</b>]]></description><link>https://www.france24.com/fr/news/world-1</link></item>
    <item><title>Unsafe</title><link>http://example.com/story</link></item>
  </channel></rss>`;
  const items = parseRssItems(xml, source);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "World & Haiti");
  assert.equal(items[0].description, "Latest update");
  assert.equal(items[0].url, "https://www.france24.com/fr/news/world-1");
});

test("fetchNews requests approved publisher feeds and filters results", async () => {
  const requested = [];
  const result = await fetchNews({
    query:"Haiti",
    fetchImpl:async input => {
      const url = new URL(input);
      requested.push(url.toString());
      if (url.hostname === "www.radiotoutmoun.com") {
        return response('<html><link rel="alternate" type="application/rss+xml" href="/feed.xml"></html>');
      }
      if (url.hostname === "www.rtnh.ht") return response("<html><title>TNH</title></html>");
      return response(`<rss><channel><item><title>Haiti update</title><link>https://${url.hostname}/news/1</link><description>Latest Haiti report</description></item><item><title>Other story</title><link>https://${url.hostname}/news/2</link></item></channel></rss>`);
    }
  });
  assert.ok(requested.some(url => url.includes("france24.com")));
  assert.ok(result.items.length >= 1);
  assert.ok(result.items.every(item => /haiti/i.test(item.title + " " + item.description)));
  assert.ok(result.items.some(item => item.title === "Haiti update"));
});
