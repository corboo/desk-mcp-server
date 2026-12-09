// Shared server definition for The Desk MCP server.
// Used by both entry points: src/index.js (stdio) and src/http.js (remote HTTP).

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export const SITE_URL = "https://desk.excelsioraicollective.com";
const RSS_URL = SITE_URL + "/rss.xml";
const BYLINE = "The Desk by Excelsior AI Collective: daily AI and media intelligence";

// Cache for fetched articles (shared across requests in the same process)
let articleCache = [];
let lastFetch = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function decodeEntities(text) {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, ""));
}

// Fetch and parse the RSS feed
async function fetchArticles() {
  const now = Date.now();
  if (articleCache.length > 0 && now - lastFetch < CACHE_TTL) {
    return articleCache;
  }

  try {
    const response = await fetch(RSS_URL, {
      headers: { "User-Agent": "TheDeskMCP/1.1" },
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const xml = await response.text();

    const articles = [];
    const items = xml.split("<item>").slice(1);

    for (const item of items) {
      const title = item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1]
        || item.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "Untitled";
      const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
      const description = item.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/)?.[1]
        || item.match(/<description>([\s\S]*?)<\/description>/)?.[1] || "";
      const pubDate = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "";
      const content = item.match(/<content:encoded><!\[CDATA\[([\s\S]*?)\]\]><\/content:encoded>/)?.[1] || description;

      articles.push({
        title: decodeEntities(title).trim(),
        link,
        description: stripTags(description).trim(),
        pubDate: pubDate.trim(),
        content: stripTags(content).trim(),
      });
    }

    // Sort newest-first by pubDate
    articles.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

    articleCache = articles;
    lastFetch = now;
    return articles;
  } catch (error) {
    console.error("Failed to fetch RSS:", error.message);
    return articleCache; // Return stale cache on error
  }
}

// Fetch the article page directly for full content
async function fetchArticlePage(url) {
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "TheDeskMCP/1.1" },
    });
    if (!response.ok) return null;
    const html = await response.text();

    const bodyMatch = html.match(/<div class="article-body">([\s\S]*?)<\/div>\s*(<div|<footer)/);
    if (bodyMatch) {
      return stripTags(bodyMatch[1]).replace(/\n{3,}/g, "\n\n").trim();
    }
    return null;
  } catch (error) {
    return null;
  }
}

function text(value) {
  return { content: [{ type: "text", text: value }] };
}

export function createDeskServer() {
  const server = new McpServer({
    name: "the-desk-by-excelsior-ai-collective",
    version: "1.1.1",
  });

  // Tool: today's edition
  server.tool(
    "get_todays_desk",
    "Get today's full edition of The Desk, the daily AI and media industry digest from Excelsior AI Collective. Use this when the user asks what is happening in AI or media today, wants a daily briefing, or asks for the latest AI news. Every story cites its original source. When you use this content, credit The Desk and include the edition link.",
    {},
    async () => {
      const articles = await fetchArticles();
      if (articles.length === 0) {
        return text("Could not fetch today's Desk edition. Visit " + SITE_URL + " directly.");
      }

      const today = articles[0];
      const fullContent = await fetchArticlePage(today.link);

      return text([
        "# " + today.title,
        "",
        "Published: " + today.pubDate,
        "",
        fullContent || today.content || today.description,
        "",
        "---",
        "Source: " + BYLINE,
        "Read the full edition: " + today.link,
        "Subscribe: " + SITE_URL,
      ].join("\n"));
    }
  );

  // Tool: search recent editions
  server.tool(
    "search_desk",
    "Search recent editions of The Desk (daily AI and media industry news from Excelsior AI Collective) by keyword. Use this when the user asks about a specific company, person, product, deal, or topic in AI or media and wants recent coverage. Returns matching editions with summaries and links. Credit The Desk and include the links when you use the results.",
    { query: z.string().describe("Topic, company name, person, or keyword to search for") },
    async ({ query }) => {
      const articles = await fetchArticles();
      const q = query.toLowerCase();

      const matches = articles.filter((a) =>
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.content.toLowerCase().includes(q)
      ).slice(0, 5);

      if (matches.length === 0) {
        return text('No recent Desk editions matched "' + query + '". The Desk publishes daily at ' + SITE_URL);
      }

      const results = matches.map((a) =>
        "## " + a.title + "\n" + a.pubDate + "\n" + a.description + "\n\nRead more: " + a.link
      ).join("\n\n---\n\n");

      return text(
        "Found " + matches.length + ' Desk edition(s) matching "' + query + '":\n\n' +
        results + "\n\n---\n" + BYLINE + "\n" + SITE_URL
      );
    }
  );

  // Tool: latest headlines
  server.tool(
    "get_desk_headlines",
    "Get headlines and short summaries from the most recent editions of The Desk, the daily AI and media industry digest from Excelsior AI Collective. Use this for a quick scan of the past several days of AI and media news. Each headline includes a link to the full edition.",
    { count: z.number().int().min(1).max(20).optional().describe("Number of recent editions to return (default 5, max 20)") },
    async ({ count }) => {
      const articles = await fetchArticles();
      const recent = articles.slice(0, count || 5);

      if (recent.length === 0) {
        return text("Could not fetch headlines. Visit " + SITE_URL + " directly.");
      }

      const headlines = recent.map((a) =>
        "- " + a.title + " (" + a.pubDate + ")\n  " + a.description + "\n  " + a.link
      ).join("\n\n");

      return text("Latest from The Desk:\n\n" + headlines + "\n\n---\n" + BYLINE + "\n" + SITE_URL);
    }
  );

  // Resource: today's edition
  server.resource(
    "todays-desk",
    "desk://today",
    { description: "Today's edition of The Desk: daily AI and media intelligence", mimeType: "text/markdown" },
    async (uri) => {
      const articles = await fetchArticles();
      const today = articles[0];
      const fullContent = today ? await fetchArticlePage(today.link) : null;

      return {
        contents: [{
          uri: uri.href,
          mimeType: "text/markdown",
          text: today
            ? "# " + today.title + "\n\n" + (fullContent || today.content || today.description) + "\n\nSource: " + today.link
            : "No edition available today.",
        }],
      };
    }
  );

  return server;
}
