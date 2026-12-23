"use strict";

const FEED_URL = "https://feeds.bbci.co.uk/news/world/rss.xml";

function decodeEntities(value) {
  return String(value || "")
    .replace(/<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/<[^>]*>/g, " ").replace(/\\s+/g, " ").trim();
}

function parseRssItems(xml, limit = 5) {
  if (typeof xml !== "string") return [];
  const items = [];
  const re = /<item\\b[^>]*>([\\s\\S]*?)<\\/item>/gi;
  let match;
  while ((match = re.exec(xml)) && items.length < Math.max(1, Math.min(10, limit))) {
    const block = match[1];
    const read = tag => {
      const found = block.match(new RegExp("<" + tag + "\\b[^>]*>([\\s\\S]*?)<\\/" + tag + ">", "i"));
      return found ? decodeEntities(found[1]) : "";
    };
    const title = read("title");
    const link = read("link");
    const description = read("description");
    if (!title || !link) continue;
    try {
      const url = new URL(link);
      if (url.protocol !== "https:" || url.hostname !== "www.bbc.co.uk" && url.hostname !== "bbc.com" && url.hostname !== "www.bbc.com") continue;
      items.push({ title:title.slice(0, 220), description:description.slice(0, 260), url:url.toString() });
    } catch {}
  }
  return items;
}

async function fetchNews({ fetchImpl = fetch, query = "", limit = 5 } = {}) {
  const response = await fetchImpl(FEED_URL, {
    headers:{ Accept:"application/rss+xml, application/xml, text/xml" },
    signal:AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("Sèvis nouvèl la pa disponib kounye a.");
  const xml = await response.text();
  let items = parseRssItems(xml, 10);
  const term = String(query || "").trim().toLocaleLowerCase();
  if (term) items = items.filter(item => (item.title + " " + item.description).toLocaleLowerCase().includes(term));
  return items.slice(0, Math.max(1, Math.min(5, Number(limit) || 5)));
}

async function sendNews(ctx) {
  const query = (ctx.args || []).join(" ").trim();
  const items = await fetchNews({ query, limit:5 });
  if (!items.length) return query ? "Mwen pa jwenn nouvèl ki koresponn ak rechèch sa a." : "Pa gen nouvèl disponib kounye a.";
  const lines = items.map((item, index) =>
    (index + 1) + ". *" + item.title + "*" +
    (item.description ? "\\n" + item.description : "") +
    "\\n" + item.url
  );
  return "📰 *Dènye nouvèl entènasyonal (BBC)*\\n\\n" + lines.join("\\n\\n");
}

function registerNewsCommand(registerCommand) {
  registerCommand({
    name:"news",
    description:"Montre dènye nouvèl entènasyonal; ou ka mete yon mo pou filtre.",
    platforms:["whatsapp"],
    execute:sendNews
  });
}

module.exports = { FEED_URL, decodeEntities, parseRssItems, fetchNews, sendNews, registerNewsCommand };
