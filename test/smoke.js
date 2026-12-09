// Smoke test: starts the stdio server, completes the MCP handshake, and checks the tool list.
// Run with `npm test`. It does not need the live site to be reachable.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const EXPECTED = ["get_desk_headlines", "get_todays_desk", "search_desk"];

const client = new Client({ name: "desk-smoke-test", version: "1.0.0" });
await client.connect(new StdioClientTransport({ command: "node", args: ["src/index.js"] }));

const { tools } = await client.listTools();
const names = tools.map((tool) => tool.name).sort();
const { resources } = await client.listResources();

// Calls a tool end to end. With the site reachable this prints real headlines.
const result = await client.callTool({ name: "get_desk_headlines", arguments: { count: 3 } });
await client.close();

if (JSON.stringify(names) !== JSON.stringify(EXPECTED)) {
  console.error("FAIL: expected tools " + EXPECTED.join(", ") + " but got " + names.join(", "));
  process.exit(1);
}
if (!resources.some((resource) => resource.uri === "desk://today")) {
  console.error("FAIL: resource desk://today is missing");
  process.exit(1);
}

console.log("PASS: " + names.length + " tools and the desk://today resource are registered.");
console.log("\nSample output from get_desk_headlines:\n");
console.log(result.content[0].text);
