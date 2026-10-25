# opencode-veo

> Generate 720p 24fps videos inside OpenCode using Google Veo.

`opencode-veo` brings Google Veo video generation to OpenCode as a native plugin, an MCP tool, and an agent skill. It handles the full generation lifecycle: prompt submission, asynchronous queue polling, and automatic MP4 download.

---

## Features

- **Google Veo Video Generation**: Outputs 720p, 24fps MP4 video with native audio.
- **Full Automation**: Submits the prompt, monitors the asynchronous generation job, and downloads the finished video.
- **OpenCode Native Plugin**: Zero-configuration discovery via `opencode.json` and `.opencode/plugins/`.
- **MCP Server**: Compatible with Claude Desktop, Cursor, OpenCode, and any MCP client over stdio.
- **Agent Skill**: Provides the `veo` skill with optimal video prompting conventions.
- **Multi-Account & Auto-Rotation**: Automatically rotates through backup accounts if an account hits rate limits.

---

## Quick Start

### Option 1: OpenCode Plugin

Add to your project's `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": [
    "opencode-veo"
  ]
}
```

Now any OpenCode agent can call `veo_generate_video` to generate videos directly in your session!

### Option 2: MCP Server (Claude Desktop / Cursor / OpenCode)

Add to your MCP configuration:

```json
{
  "mcpServers": {
    "veo": {
      "command": "npx",
      "args": ["-y", "opencode-veo", "mcp"]
    }
  }
}
```

### Option 3: Command Line

```bash
# Generate a video and save to disk
npx opencode-veo "A red sports car driving along a coastal highway at sunset, cinematic 4k" -o car.mp4
```

---

## Setup & Authentication

Google Veo requires an authenticated Google account with Gemini Pro / Advanced access.

### Method 1: `cookies.json`

Save your cookies in `cookies.json` (either in your workspace root or in `~/.config/opencode/cookies.json` for global access):

```json
{
  "__Secure-1PSID": "...",
  "__Secure-1PSIDTS": "..."
}
```

Multi-account format:

```json
{
  "accounts": [
    { "name": "main", "__Secure-1PSID": "...", "__Secure-1PSIDTS": "..." },
    { "name": "backup", "__Secure-1PSID": "...", "__Secure-1PSIDTS": "..." }
  ]
}
```

### Method 2: Environment Variable

```bash
export VEO_COOKIE="__Secure-1PSID=...; __Secure-1PSIDTS=..."
```

---

## Tools

| Tool | Parameters | Description |
|---|---|---|
| `veo_generate_video` | `prompt` (string), `destPath` (string), `timeout` (number), `account` (string) | Triggers Veo generation, polls until rendering is complete, downloads the MP4, and returns the file path |
| `veo_poll_video` | `chatId` (string), `destPath` (string), `timeout` (number) | Polls an in-progress generation session by chat ID and downloads when ready |
| `veo_list_accounts` | none | Lists loaded Google accounts and active status |
| `veo_switch_account` | `account` (string) | Switches the active Google account on the fly |

---

## License

MIT &copy; [etrnkz](https://github.com/etrnkz)
