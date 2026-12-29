# Quick Start

[← Back to README](../README.md)

> **Note:** Google Gemini cookies can be large. If Node rejects headers, set `NODE_OPTIONS=--max-http-header-size=65536`.

## OpenCode Plugin

Add to `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": ["@etrnkz/opencode-veo"]
}
```

## MCP Server

Compatible with Claude Desktop, Cursor, OpenCode, and any stdio MCP client:

```json
{
  "mcpServers": {
    "veo": {
      "command": "npx",
      "args": ["-y", "@etrnkz/opencode-veo", "mcp"],
      "env": {
        "NODE_OPTIONS": "--max-http-header-size=65536"
      }
    }
  }
}
```

## CLI

```bash
# Generate a video
npx @etrnkz/opencode-veo "A red sports car on a coastal highway at sunset" -o car.mp4 -t 900 -a main

# Poll an existing job
npx @etrnkz/opencode-veo --poll <chatId> -o car.mp4 -t 600

# List loaded accounts
npx @etrnkz/opencode-veo --list-accounts

# Help / version
npx @etrnkz/opencode-veo --help
npx @etrnkz/opencode-veo --version
```
