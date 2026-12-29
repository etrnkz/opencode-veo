# Auth

[← Back to README](../README.md)

Requires a Google account with Gemini Pro / Advanced access. Never commit `cookies.json` (it is already in `.gitignore`).

## Getting Cookies

1. Open [gemini.google.com](https://gemini.google.com) while signed in.
2. Open DevTools → **Application** → **Cookies** → `https://gemini.google.com`.
3. Copy `__Secure-1PSID` and `__Secure-1PSIDTS`.

Cookies expire periodically; refresh them if requests fail with an auth error.

## `cookies.json`

Searched in order:

1. `./cookies.json`
2. `~/.config/opencode/cookies.json`
3. `~/.gemini/cookies.json`
4. `~/cookies.json`

Single account:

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

Checked in order: `VEO_COOKIE`, `GEMINI_COOKIE`, `COOKIE`.

```bash
export VEO_COOKIE="__Secure-1PSID=...; __Secure-1PSIDTS=..."
```
