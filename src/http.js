#!/usr/bin/env node

// Remote (Streamable HTTP) entry point. Host this at a public HTTPS URL so people can add
// The Desk as a connector by URL, with no config file and no local install.
//
//   PORT=3000 node src/http.js
//   MCP endpoint:  POST /mcp
//   Health check:  GET  /health
//
// Stateless: each request gets a fresh server and transport, so it scales horizontally
// and needs no session storage. Every request writes one JSON line to stdout, which is
// the usage log (which tools are called, and how often).

import { createServer } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createDeskServer } from "./server.js";

const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY_BYTES = 1024 * 1024;

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function rpcError(res, status, message) {
  sendJson(res, status, { jsonrpc: "2.0", error: { code: -32000, message }, id: null });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function logUsage(body, req) {
  const messages = Array.isArray(body) ? body : [body];
  for (const message of messages) {
    if (!message || !message.method) continue;
    console.log(JSON.stringify({
      time: new Date().toISOString(),
      method: message.method,
      tool: message.method === "tools/call" ? message.params?.name : undefined,
      client: message.method === "initialize" ? message.params?.clientInfo?.name : undefined,
      userAgent: req.headers["user-agent"],
    }));
  }
}

const httpServer = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");

  // CORS, so browser-based MCP clients can connect
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname === "/health") {
    sendJson(res, 200, { status: "ok", name: "the-desk-mcp" });
    return;
  }

  if (pathname !== "/mcp") {
    sendJson(res, 404, { error: "Not found. The MCP endpoint is POST /mcp" });
    return;
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    rpcError(res, 405, "Method not allowed. This server is stateless: use POST /mcp");
    return;
  }

  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch (error) {
    rpcError(res, 400, "Invalid JSON body");
    return;
  }

  logUsage(body, req);

  try {
    const server = createDeskServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      transport.close();
      server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, body);
  } catch (error) {
    console.error("MCP request failed:", error);
    if (!res.headersSent) rpcError(res, 500, "Internal server error");
  }
});

httpServer.listen(PORT, () => {
  console.error("The Desk MCP Server (HTTP) listening on port " + PORT + ", endpoint /mcp");
});
