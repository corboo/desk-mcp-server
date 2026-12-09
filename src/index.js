#!/usr/bin/env node

// Local (stdio) entry point. This is what `npx` runs for Claude Desktop, Cursor, and Windsurf.

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createDeskServer, SITE_URL } from "./server.js";

async function main() {
  const server = createDeskServer();
  await server.connect(new StdioServerTransport());
  // stdout is reserved for the MCP protocol, so status messages go to stderr.
  console.error("The Desk MCP Server running, fetching from " + SITE_URL);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
