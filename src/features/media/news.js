"use strict";

const MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_ITEMS_PER_FEED = 20;
const REQUEST_TIMEOUT_MS = 6000;

const SOURCES = [
  { name:"France 24 — Haïti", host:"www.france24.com", feed:"https://www.france24.com/fr/tag/ha%C3%AFti/rss", homepage:"https://www.france24.com/fr/" },
  { name:"RFI — Haïti", host:"www.rfi.fr", feed:"https://www.rfi.fr/fr/tag/ha%C3%AFti/rss", homepage:"https://www.rfi.fr/fr/" },
  { name:"France 24 — Monde", host:"www.france24.com", feed:"https://www.france24.com/fr/rss", homepage:"https://www.france24.com/fr/" },
  { name:"Radio Télé Tout Moun", host:"www.radiotoutmoun.com", homepage:"https://www.radiotoutmoun.com/" },
  { name:"Télévision Nationale d'Haïti (TNH)", host:"www.rtnh.ht", homepage:"https://www.rtnh.ht/" }
];

function safePublisherUrl(value, expectedHost, baseUrl) {
  try {
    const url = new URL(value, baseUrl);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (url.hostname.toLowerCase() !== expectedHost || (url.port && url.port !== "443")) return null;
    return url;
  } catch { return null; }
}

async function readLimitedBody(response, maxBytes = MAX_RESPONSE_BYTES) {
  const declared = Number(response.headers?.get?.("content-length") || 0);
  if (declared > maxBytes) throw new Error("response too large");
  if (!response.body?.getReader) {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) throw new Error("response too large");
    return text;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("response too large");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function fetchPublisherText(input, expectedHost, fetchImpl = fetch) {
  let url = safePublisherUrl(input, expectedHost);
  if (!url) throw new Error("publisher URL rejected");
  for (let redirects = 0; redirects <= 2; redirects += 1) {
    const response = await fetchImpl(url, {
      redirect:"manual",
      headers:{ Accept:"application/rss+xml, application/atom+xml, application/xml, text/html;q=0.8" },
      signal:AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if ([301,302,303,307,308].includes(response.status)) {
      const location = response.headers?.get?.("location");
      const next = location && safePublisherUrl(location, expectedHost, url);
      if (!next || redirects === 2) throw new Error("publisher redirect rejected");
      url = next;
      continue;
    }
    if (!response.ok) throw new Error("publisher returned " + response.status);
    return { text:await readLimitedBody(response), url };
  }
  throw new Error("too many redirects");
}

function decodeEntities(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/gi,"&").replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
    .replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'")
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
    .replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
}

function readTag(block, tag) {
  const match = block.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + tag + "\\s*>","i"));
  return match ? decodeEntities(match[1]) : "";
}

function parseRssItems(xml, source, limit = MAX_ITEMS_PER_FEED) {
  if (typeof xml !== "string") return [];
  const blocks = xml.match(/<(?:item|entry)(?:\s[^>]*)?>[\s\S]*?<\/(?:item|entry)\s*>/gi) || [];
  return blocks.slice(0,Math.max(1,Math.min(MAX_ITEMS_PER_FEED,limit))).flatMap(block => {
    const title = readTag(block,"title");
    let link = readTag(block,"link") || readTag(block,"guid");
    if (!link) link = block.match(/<link[^>]+href=["']([^"']+)["']/i)?.[1] || "";
    const url = safePublisherUrl(link,source.host);
    if (!title || !url) return [];
    return [{
      title:title.slice(0,220),
      description:(readTag(block,"description") || readTag(block,"summary") || readTag(block,"content")).slice(0,360),
      url:url.toString(),
      source:source.name,
      published:readTag(block,"pubDate") || readTag(block,"published") || readTag(block,"updated")
    }];
  });
}

function discoverFeedUrl(html, source, homepage) {
  const tags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of tags) {
    if (!/application\/(?:rss\+xml|atom\+xml)/i.test(tag) || !/rel=["'][^"']*alternate[^"']*["']/i.test(tag)) continue;
    const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
    const url = href && safePublisherUrl(href,source.host,homepage);
    if (url) return url.toString();
  }
  return null;
}

function normalize(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
}

async function fetchNews({ fetchImpl = fetch, query = "", limit = 5 } = {}) {
  const term = normalize(query);
  const sources = SOURCES.filter(source => {
    if (!term || /haiti|ayiti/.test(term)) return true;
    if (/technology|technologie|tech|ai|artificial|science|sciences/.test(term)) return source.name.includes("France 24");
    return true;
  });
  const results = [];
  const unavailable = [];
  const seen = new Set();
  await Promise.all(sources.map(async source => {
    try {
      let feedUrl = source.feed;
      if (!feedUrl) {
        const page = await fetchPublisherText(source.homepage,source.host,fetchImpl);
        feedUrl = discoverFeedUrl(page.text,source,page.url);
        if (!feedUrl) { unavailable.push(source.name + " (sit disponib, men pa gen RSS/Atom detekte)"); return; }
      }
      const feed = await fetchPublisherText(feedUrl,source.host,fetchImpl);
      for (const item of parseRssItems(feed.text,source)) {
        const haystack = normalize(item.title + " " + item.description + " " + item.source);
        if (term && !haystack.includes(term)) continue;
        if (seen.has(item.url)) continue;
        seen.add(item.url);
        results.push(item);
      }
    } catch { unavailable.push(source.name + " (pa disponib kounye a)"); }
  }));
  results.sort((a,b) => Date.parse(b.published || 0) - Date.parse(a.published || 0));
  return { items:results.slice(0,Math.max(1,Math.min(6,Number(limit)||5))), unavailable };
}

async function sendNews(ctx) {
  const query = (ctx.args || []).join(" ").trim();
  const result = await fetchNews({ query, limit:5, fetchImpl:ctx.fetchImpl || fetch });
  if (!result.items.length) {
    const status = result.unavailable.length ? "\nSous ki pa reponn oswa ki pa gen RSS: " + result.unavailable.join("; ") + "." : "";
    return "📰 NOVARA NEWS — Mwen pa jwenn atik ki koresponn ak rechèch sa a nan flux piblik ki disponib yo. Eseye .update news Haiti oswa yon lòt mo kle." + status +
      "\nSit sous yo: France 24, RFI, Radio Télé Tout Moun ak TNH. Pa gen tit nouvèl ki envante.";
  }
  const lines = result.items.map((item,index) =>
    (index+1) + ". *" + item.title + "*" +
    (item.description ? "\n" + item.description : "") +
    "\n" + item.source + (item.published ? " · " + item.published : "") + "\n" + item.url
  );
  const status = result.unavailable.length ? "\nSous ki pa reponn oswa ki pa gen RSS detekte: " + result.unavailable.join("; ") + "." : "";
  return "📰 *NOVARA NEWS*" + (query ? " — " + query : "") + "\n\n" + lines.join("\n\n") +
    status + "\n\nRezime sa yo soti nan tit/deskripsyon flux piblik yo. Ouvri lyen an pou li atik konplè a.";
}

function registerNewsCommand(registerCommand) {
  registerCommand({ name:"news", description:"Montre nouvèl ki soti nan sous piblik verifye.", platforms:["whatsapp"], execute:sendNews });
}

module.exports = { SOURCES, safePublisherUrl, readLimitedBody, fetchPublisherText, decodeEntities, parseRssItems, discoverFeedUrl, fetchNews, sendNews, registerNewsCommand };
