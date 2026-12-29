# Tools

[← Back to README](../README.md)

| Tool | Args (defaults) | Action |
|---|---|---|
| `veo_generate_video` | `prompt`*, `destPath` (`"generated_video.mp4"`), `timeout` (`900`s), `account` | Generate, poll, and download first MP4 |
| `veo_poll_video` | `chatId`*, `destPath` (`"generated_video.mp4"`), `timeout` (`600`s) | Poll an existing job and download |
| `veo_list_accounts` | — | List loaded accounts as JSON |
| `veo_switch_account` | `account`* (name or index string) | Switch active account |

`*` required
