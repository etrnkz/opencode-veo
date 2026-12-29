# Quick Start

[← Back to README](../README.md)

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
      "args": ["-y", "@etrnkz/opencode-veo", "mcp"]
    }
  }
}
```

## CLI

```bash
# Generate a video
npx @etrnkz/opencode-veo "A red sports car on a coastal highway at sunset" -o car.mp4

# Poll an existing job
npx @etrnkz/opencode-veo --poll <chatId> -o car.mp4

# List loaded accounts
npx @etrnkz/opencode-veo --list-accounts
```
