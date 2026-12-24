"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { countryName, validateMediaUrl, fetchPiesImageBuffer } = require("../src/features/media/pies");

test("accepts only supported country aliases", () => {
  assert.equal(countryName("KOREA"), "South Korea");
  assert.equal(countryName("../japan"), null);
  assert.equal(countryName("unknown"), null);
});

test("rejects non-Wikimedia or non-HTTPS media URLs", () => {
  assert.throws(() => validateMediaUrl("http://upload.wikimedia.org/a.jpg"));
  assert.throws(() => validateMediaUrl("https://evil.example/a.jpg"));
});

test("fetches a bounded image from the fixed Wikimedia API and approved media host", async () => {
  const calls = [];
  const image = Buffer.from("fake-image");
  const result = await fetchPiesImageBuffer("japan", {
    fetchImpl:async (url) => {
      calls.push(String(url));
      if (calls.length === 1) return {
        ok:true, headers:{ get:()=>"100" },
        arrayBuffer:async()=>Buffer.from(JSON.stringify({query:{pages:{"1":{imageinfo:[{thumburl:"https://upload.wikimedia.org/thumb/example.jpg"}]}}}}))
      };
      return {
        ok:true, headers:{ get:(key)=>key==="content-type"?"image/jpeg":"9" },
        arrayBuffer:async()=>image
      };
    }
  });
  assert.equal(result.country, "Japan");
  assert.equal(result.mimeType, "image/jpeg");
  assert.deepEqual(result.buffer, image);
  assert.match(calls[0], /^https:\/\/commons\.wikimedia\.org\/w\/api\.php\?/);
  assert.equal(calls[1], "https://upload.wikimedia.org/thumb/example.jpg");
});

test("rejects unsupported country before making a network request", async () => {
  let called = false;
  await assert.rejects(fetchPiesImageBuffer("not-a-country", { fetchImpl:async()=>{called=true;} }));
  assert.equal(called, false);
});
