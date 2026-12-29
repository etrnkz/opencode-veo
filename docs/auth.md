# Auth

[← Back to README](../README.md)

Requires a Google account with Gemini Pro / Advanced access.

## `cookies.json`

Place in your workspace root or `~/.config/opencode/cookies.json`:

```json
{
  "__Secure-1PSID": "...",
  "__Secure-1PSIDTS": "..."
}
```

Multi-account auto-rotation:

```json
{
  "accounts": [
    { "name": "main", "__Secure-1PSID": "...", "__Secure-1PSIDTS": "..." },
    { "name": "backup", "__Secure-1PSID": "...", "__Secure-1PSIDTS": "..." }
  ]
}
```

## Environment Variable

```bash
export VEO_COOKIE="__Secure-1PSID=...; __Secure-1PSIDTS=..."
```
