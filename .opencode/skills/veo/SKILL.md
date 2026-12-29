---
name: veo
description: Generate real 720p 24fps videos inside OpenCode using Google Veo. Use when the user asks to generate a video, create animation, render a clip, or poll an in-progress video generation.
---

# Google Veo Video Generation for OpenCode

Generate videos using Google's Veo model through Gemini.

## Tools
- `veo_generate_video`: Triggers generation, waits for rendering (takes ~2-4 minutes), and downloads the MP4 file to disk.
- `veo_poll_video`: Checks or awaits an existing session by `chatId`.
- `veo_list_accounts`: Shows configured Google accounts and their status.
- `veo_switch_account`: Switches the active Google account.

## Best Prompting Practices for Veo
- **Subject**: Describe the subject in detail (e.g. "a golden retriever puppy").
- **Motion**: Explicitly state the movement (e.g. "running through green grass, jumping over a small log").
- **Camera**: Specify the camera perspective (e.g. "close-up tracking shot", "cinematic wide angle, slow motion").
- **Lighting & Style**: Add atmosphere (e.g. "golden hour sunlight, photorealistic 720p").
- **Duration**: Mention "4 seconds" or "5 seconds".

## Authentication
Save Google cookies in `./cookies.json`, `~/.config/opencode/cookies.json`, `~/.gemini/cookies.json`, or `~/cookies.json`:
```json
{
  "__Secure-1PSID": "...",
  "__Secure-1PSIDTS": "..."
}
```
Or set `VEO_COOKIE`, `GEMINI_COOKIE`, or `COOKIE`.
