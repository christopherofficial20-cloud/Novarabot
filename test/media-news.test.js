"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { decodeEntities, parseRssItems, fetchNews, FEED_URL } = require("../src/features/media/news");

test("decodes RSS text and removes embedded markup", () => {
  assert.equal(decodeEntities("<![CDATA[World &amp; News <b>today</b>]]>"), "World & News today");
});

test("parses safe BBC HTTPS links and ignores unsafe links", () => {
  const xml = `<rss><channel>
    <item><title>World &amp; Haiti</title><description><![CDATA[Latest <b>update</b>]]></description><link>https://www.bbc.com/news/world-1</link></item>
    <item><title>Unsafe</title><link>http://example.com/story</link></item>
  </channel></rss>`;
  assert.deepEqual(parseRssItems(xml), [{
    title:"World & Haiti", description:"Latest update", url:"https://www.bbc.com/news/world-1"
  }]);
});

test("fetchNews requests the fixed feed and filters results", async () => {
  let requested;
  const result = await fetchNews({
    query:"haiti",
    fetchImpl:async url => {
      requested = url;
      return { ok:true, text:async()=>`<rss><item><title>Haiti update</title><link>https://www.bbc.co.uk/news/1</link></item><item><title>Other story</title><link>https://www.bbc.co.uk/news/2</link></item></rss>` };
    }
  });
  assert.equal(requested, FEED_URL);
  assert.equal(result.length, 1);
  assert.equal(result[0].title, "Haiti update");
});
