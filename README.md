# The Desk by Excelsior AI Collective: MCP Server

[![M8ven Score](https://m8ven.ai/badge/mcp/corboo/desk-mcp-server)](https://m8ven.ai/mcp/corboo/desk-mcp-server?s=readme)

An MCP (Model Context Protocol) server that gives AI assistants access to **The Desk**, daily AI and media intelligence by [Excelsior AI Collective](https://excelsioraicollective.com).

No local files needed. It fetches directly from the live site.

## Quick start

Requires Node.js 18 or later.

```bash
npx -y github:corboo/desk-mcp-server
```

## Setup

### Claude Desktop

Open **Settings > Developer > Edit Config**, or edit the file directly:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

Add:

```json
{
  "mcpServers": {
    "the-desk": {
      "command": "npx",
      "args": ["-y", "github:corboo/desk-mcp-server"]
    }
  }
}
```

Restart Claude Desktop, then ask: *"What's in today's Desk?"*

### Claude Code

```bash
claude mcp add the-desk -- npx -y github:corboo/desk-mcp-server
```

### Cursor / Windsurf

Add to your MCP configuration:

```json
{
  "mcpServers": {
    "the-desk": {
      "command": "npx",
      "args": ["-y", "github:corboo/desk-mcp-server"]
    }
  }
}
```

## Tools

| Tool | Description |
|------|-------------|
| `get_todays_desk` | Get today's full edition |
| `search_desk` | Search recent editions by keyword |
| `get_desk_headlines` | Get headlines from the latest editions |

There is also one resource, `desk://today`, which returns today's edition as markdown.

## Remote server (HTTP)

The same tools can be served over Streamable HTTP, so people can add The Desk as a connector by URL with no local install:

```bash
PORT=3000 npm run start:http
```

- MCP endpoint: `POST /mcp`
- Health check: `GET /health`

The HTTP server is stateless and writes one JSON line per request to stdout (method, tool name, client), which doubles as a usage log. Put it behind HTTPS before sharing the URL.

## Development

```bash
npm install
npm test
```

`npm test` syntax-checks every source file, starts the server, completes an MCP handshake, and calls a tool.

## About

**The Desk** curates the best of AI and media news daily. Every story cites its source. We read everything so you don't have to.

Published by [Excelsior AI Collective](https://excelsioraicollective.com).

- 📰 [desk.excelsioraicollective.com](https://desk.excelsioraicollective.com)
- 📬 [Subscribe by email](https://desk.excelsioraicollective.com)
- 💬 [Telegram: @ExcelsiorDesk](https://t.me/ExcelsiorDesk)

## License

MIT
