# The Desk MCP Server

[![M8ven Score](https://m8ven.ai/badge/mcp/corboo-desk-mcp-server-9k4xx8?v=9da22859734f2025b10a982d13ec5d64)](https://m8ven.ai/mcp/corboo-desk-mcp-server-9k4xx8?s=readme)

An MCP (Model Context Protocol) server that gives AI assistants access to **The Desk** — daily AI and media intelligence by [Excelsior AI Collective](https://excelsioraicollective.com).

No local files needed. Fetches directly from the live site.

## Install

```bash
npx @excelsior/desk-mcp-server
```

## Setup

### Claude Desktop

Add to `~/.claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "the-desk": {
      "command": "npx",
      "args": ["-y", "@excelsior/desk-mcp-server"]
    }
  }
}
```

Restart Claude Desktop. Then ask: *"What's the latest AI news?"*

### Cursor / Windsurf

Add to your MCP configuration:

```json
{
  "the-desk": {
    "command": "npx",
    "args": ["-y", "@excelsior/desk-mcp-server"]
  }
}
```

## Tools

| Tool | Description |
|------|-------------|
| `get_todays_desk` | Get today's full edition |
| `search_desk` | Search the archive by keyword |
| `get_desk_headlines` | Get the latest headlines |

## About

**The Desk** curates the best of AI and media news daily. Every story cites its source. We read everything so you don't have to.

Published by [Excelsior AI Collective](https://excelsioraicollective.com).

📰 [desk.excelsioraicollective.com](https://desk.excelsioraicollective.com)
📬 [Subscribe by email](https://desk.excelsioraicollective.com)
💬 [Telegram: @ExcelsiorDesk](https://t.me/ExcelsiorDesk)

## License

MIT
