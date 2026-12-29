# opencode-veo

Generate 720p 24fps MP4 videos with audio inside OpenCode using Google Veo via [`@etrnkz/gemini-api`](https://www.npmjs.com/package/@etrnkz/gemini-api).

[Usage](#usage) · [Auth](#auth) · [Tools](#tools) · [Files](#files)

## Usage

**OpenCode plugin** — add to [`opencode.json`](./opencode.json):

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugin": ["@etrnkz/opencode-veo"]
}
```

**MCP server** (Claude Desktop, Cursor, OpenCode):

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

**CLI**:

```bash
npx @etrnkz/opencode-veo "A red sports car on a coastal highway at sunset" -o car.mp4
```

## Auth

Requires a Google account with Gemini Pro / Advanced access.

- **`cookies.json`** in your workspace root or `~/.config/opencode/cookies.json`:

```json
{
  "__Secure-1PSID": "...",
  "__Secure-1PSIDTS": "..."
}
```

  Multi-account rotation:

```json
{
  "accounts": [
    { "name": "main", "__Secure-1PSID": "...", "__Secure-1PSIDTS": "..." },
    { "name": "backup", "__Secure-1PSID": "...", "__Secure-1PSIDTS": "..." }
  ]
}
```

- **Env var**: `export VEO_COOKIE="__Secure-1PSID=...; __Secure-1PSIDTS=..."`

## Tools

| Tool | Args | Action |
|---|---|---|
| `veo_generate_video` | `prompt`, `destPath`, `timeout`, `account` | Generate, poll, and download MP4 |
| `veo_poll_video` | `chatId`, `destPath`, `timeout` | Poll an existing job and download |
| `veo_list_accounts` | — | List loaded accounts |
| `veo_switch_account` | `account` | Switch active account |

## Files

- [CLI](./src/cli.js) · [Entry](./src/index.js) · [Core](./src/veo.js)
- [Plugin](./.opencode/plugins/veo.js) · [Skill](./.opencode/skills/veo/SKILL.md)
- [Tests](./test/test.js)

## License

[MIT](./LICENSE) © [etrnkz](https://github.com/etrnkz)
