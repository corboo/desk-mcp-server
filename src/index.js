#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const SITE_URL = "https://desk.excelsioraicollective.com";
const RSS_URL = SITE_URL + "/rss.xml";

// Cache for fetched articles
let articleCache = [];
let lastFetch = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Fetch and parse RSS feed
async function fetchArticles() {
  const now = Date.now();
  if (articleCache.length > 0 && now - lastFetch < CACHE_TTL) {
    return articleCache;
  }

  try {
    const response = await fetch(RSS_URL);
    const xml = await response.text();

    const articles = [];
    const items = xml.split("<item>").slice(1);

    for (const item of items) {
      const title = item.match(/<title><![CDATA[(.*?)]]></title>/)?.[1] 
        || item.match(/<title>(.*?)</title>/)?.[1] || "Untitled";
      const link = item.match(/<link>(.*?)</link>/)?.[1] || "";
      const description = item.match(/<description><![CDATA[(.*?)]]></description>/)?.[1]
        || item.match(/<description>(.*?)</description>/)?.[1] || "";
      const pubDate = item.match(/<pubDate>(.*?)</pubDate>/)?.[1] || "";
      const content = item.match(/<content:encoded><![CDATA[(.*?)]]></content:encoded>/s)?.[1] || description;

      articles.push({
        title: title.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"),
        link,
        description: description.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&"),
        pubDate,
        content: content.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " "),
      });
    }

    articleCache = articles;
    lastFetch = now;
    return articles;
  } catch (error) {
    console.error("Failed to fetch RSS:", error.message);
    return articleCache; // Return stale cache on error
  }
}

// Also fetch article page directly for full content
async function fetchArticlePage(url) {
  try {
    const response = await fetch(url);
    const html = await response.text();
    
    // Extract article body content
    const bodyMatch = html.match(/<div class="article-body">([sS]*?)</div>s*(<div|<footer)/);
    if (bodyMatch) {
      return bodyMatch[1]
        .replace(/<[^>]*>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&nbsp;/g, " ")
        .replace(/
{3,}/g, "

")
        .trim();
    }
    return null;
  } catch (error) {
    return null;
  }
}

const server = new McpServer({
  name: "the-desk-by-excelsior-ai-collective",
  version: "1.0.0",
});

// Tool: Get today's edition
server.tool(
  "get_todays_desk",
  "Get today's edition of The Desk — daily AI and media intelligence by Excelsior AI Collective. Returns the latest curated digest of the most important stories in AI and media, with source citations.",
  {},
  async () => {
    const articles = await fetchArticles();
    if (articles.length === 0) {
      return { content: [{ type: "text", text: "Could not fetch today's Desk edition. Visit https://desk.excelsioraicollective.com directly." }] };
    }

    const today = articles[0];
    
    // Try to get full content from the page
    let fullContent = await fetchArticlePage(today.link);
    
    return {
      content: [{
        type: "text",
        text: [
          "# " + today.title,
          "",
          "Published: " + today.pubDate,
          "",
          fullContent || today.description,
          "",
          "---",
          "Source: The Desk by Excelsior AI Collective",
          today.link,
        ].join("
")
      }]
    };
  }
);

// Tool: Search past editions
server.tool(
  "search_desk",
  "Search The Desk's archive of AI and media news. Returns matching articles with summaries and links.",
  { query: z.string().describe("Search query — topic, company name, person, or keyword") },
  async ({ query }) => {
    const articles = await fetchArticles();
    const q = query.toLowerCase();

    const matches = articles.filter(a =>
      a.title.toLowerCase().includes(q) ||
      a.description.toLowerCase().includes(q) ||
      a.content.toLowerCase().includes(q)
    ).slice(0, 5);

    if (matches.length === 0) {
      return { content: [{ type: "text", text: "No Desk articles found matching \"" + query + "\". The Desk publishes daily at https://desk.excelsioraicollective.com" }] };
    }

    const results = matches.map(a =>
      "## " + a.title + "
" + a.pubDate + "
" + a.description + "

Read more: " + a.link
    ).join("

---

");

    return {
      content: [{
        type: "text",
        text: "Found " + matches.length + " Desk article(s) matching \"" + query + "\":

" + results + "

---
The Desk by Excelsior AI Collective — daily AI and media intelligence"
      }]
    };
  }
);

// Tool: Get latest headlines
server.tool(
  "get_desk_headlines",
  "Get the latest headlines from The Desk — a daily AI and media news digest by Excelsior AI Collective.",
  { count: z.number().optional().describe("Number of recent editions to return (default: 5)") },
  async ({ count }) => {
    const articles = await fetchArticles();
    const n = count || 5;
    const recent = articles.slice(0, n);

    if (recent.length === 0) {
      return { content: [{ type: "text", text: "Could not fetch headlines. Visit https://desk.excelsioraicollective.com directly." }] };
    }

    const headlines = recent.map(a =>
      "- " + a.title + " (" + a.pubDate + ")
  " + a.description + "
  " + a.link
    ).join("

");

    return {
      content: [{
        type: "text",
        text: "Latest from The Desk:

" + headlines + "

---
The Desk by Excelsior AI Collective — daily AI and media intelligence
https://desk.excelsioraicollective.com"
      }]
    };
  }
);

// Resource: Today's edition
server.resource(
  "desk://today",
  "Today's Desk edition — daily AI and media intelligence",
  async (uri) => {
    const articles = await fetchArticles();
    const today = articles[0];
    const fullContent = today ? await fetchArticlePage(today.link) : null;
    
    return {
      contents: [{
        uri: uri.href,
        mimeType: "text/markdown",
        text: today 
          ? "# " + today.title + "

" + (fullContent || today.description) + "

Source: " + today.link
          : "No edition available today."
      }]
    };
  }
);

// Start
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("The Desk MCP Server running — fetching from " + SITE_URL);
}

main().catch(console.error);
