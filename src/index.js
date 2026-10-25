import readline from 'readline';
import { VeoClient } from './veo.js';

export { VeoClient };

export const VEO_TOOLS = [
  {
    name: 'veo_generate_video',
    description: 'Generate high-definition 720p 24fps videos inside OpenCode using Google Veo. Triggers generation, polls the session until rendering is complete, downloads the MP4, and returns the file path and metadata.',
    parameters: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: 'Detailed description of the video to generate (scene, camera movement, style, lighting, duration)',
        },
        destPath: {
          type: 'string',
          description: 'Local file path to save the generated MP4 to (default: "generated_video.mp4")',
        },
        timeout: {
          type: 'number',
          description: 'Max seconds to wait for video generation (default: 900)',
        },
        account: {
          type: 'string',
          description: 'Optional Google account name or index from cookies.json to use',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'veo_poll_video',
    description: 'Poll an existing video generation session by chatId to check if the video has finished rendering, and download the MP4 when ready.',
    parameters: {
      type: 'object',
      properties: {
        chatId: {
          type: 'string',
          description: 'The chat ID returned when the generation was started (e.g. c_1f6980cd...)',
        },
        destPath: {
          type: 'string',
          description: 'Local file path to save the generated MP4 to (default: "generated_video.mp4")',
        },
        timeout: {
          type: 'number',
          description: 'Max seconds to wait (default: 600)',
        },
      },
      required: ['chatId'],
    },
  },
  {
    name: 'veo_list_accounts',
    description: 'List all loaded Google accounts, which account is currently active, and whether cookies are loaded.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'veo_switch_account',
    description: 'Switch the active Google account by name or index for subsequent video generation requests.',
    parameters: {
      type: 'object',
      properties: {
        account: {
          type: 'string',
          description: 'Account name or numeric index to switch to',
        },
      },
      required: ['account'],
    },
  },
];

export async function executeVeoTool(client, name, args = {}) {
  switch (name) {
    case 'veo_generate_video': {
      const { prompt, destPath = 'generated_video.mp4', timeout = 900, account } = args;
      if (!prompt) throw new Error('Missing required argument: prompt');

      const res = await client.generate({ prompt, destPath, timeout, account });
      if (!res.ready) {
        return `Video generation started or in progress. Chat ID: ${res.chatId}\n${res.text || 'Still rendering...'}`;
      }

      let out = `Video generated successfully with Google Veo!\nChat ID: ${res.chatId}\n`;
      if (res.savedPath) {
        out += `Saved to: ${res.savedPath} (${res.fileSize} bytes)\n`;
      }
      for (const v of res.videos) {
        out += `\n- ${v.name} (${v.mime})\n  URL: ${v.url}\n`;
        if (v.downloadUrl) out += `  Direct download: ${v.downloadUrl}\n`;
      }
      return out.trim();
    }

    case 'veo_poll_video': {
      const { chatId, destPath = 'generated_video.mp4', timeout = 600 } = args;
      if (!chatId) throw new Error('Missing required argument: chatId');

      const res = await client.poll({ chatId, destPath, timeout });
      if (!res.ready) {
        return `Video is still rendering. Chat ID: ${res.chatId}\n${res.text || ''}`;
      }

      let out = `Video is ready!\nChat ID: ${res.chatId}\n`;
      if (res.savedPath) {
        out += `Saved to: ${res.savedPath} (${res.fileSize} bytes)\n`;
      }
      return out.trim();
    }

    case 'veo_list_accounts': {
      const accounts = client.listAccounts();
      return JSON.stringify(accounts, null, 2);
    }

    case 'veo_switch_account': {
      const { account } = args;
      if (account === undefined || account === null) throw new Error('Missing required argument: account');
      const switched = client.useAccount(account);
      return `Switched active account to: ${switched.name}`;
    }

    default:
      throw new Error(`Unknown Veo tool: ${name}`);
  }
}

// OpenCode Plugin Definition
export default async function opencodeVeoPlugin({ client: opencodeClient, project, directory, $ } = {}) {
  const veo = new VeoClient();

  const tools = {};
  for (const t of VEO_TOOLS) {
    tools[t.name] = {
      description: t.description,
      parameters: t.parameters,
      execute: async (args) => {
        return await executeVeoTool(veo, t.name, args);
      },
    };
  }

  return { tool: tools };
}

// MCP Server Implementation
export function createMcpHandler(options = {}) {
  const veo = new VeoClient(options);

  return async function handleMessage(message) {
    if (!message || typeof message !== 'object') return null;
    const { id, method, params } = message;

    if (id === undefined || id === null) {
      if (method === 'notifications/initialized') {
        process.stderr.write('[MCP Veo] Client initialized\n');
      }
      return null;
    }

    try {
      switch (method) {
        case 'initialize': {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: '2024-11-05',
              capabilities: { tools: {} },
              serverInfo: { name: 'opencode-veo', version: '1.0.0' },
            },
          };
        }

        case 'ping': {
          return { jsonrpc: '2.0', id, result: {} };
        }

        case 'tools/list': {
          const mcpTools = VEO_TOOLS.map(t => ({
            name: t.name,
            description: t.description,
            inputSchema: t.parameters,
          }));
          return { jsonrpc: '2.0', id, result: { tools: mcpTools } };
        }

        case 'tools/call': {
          const { name, arguments: args = {} } = params || {};
          try {
            const text = await executeVeoTool(veo, name, args);
            return {
              jsonrpc: '2.0',
              id,
              result: {
                content: [{ type: 'text', text }],
                isError: false,
              },
            };
          } catch (e) {
            return {
              jsonrpc: '2.0',
              id,
              result: {
                content: [{ type: 'text', text: `Error: ${e.message}` }],
                isError: true,
              },
            };
          }
        }

        default: {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32601, message: `Method not found: ${method}` },
          };
        }
      }
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: err.message || 'Internal error' },
      };
    }
  };
}

export function startMcpServer(options = {}) {
  const handleMessage = createMcpHandler(options);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });

  process.stderr.write('[MCP Veo] Google Veo Video Generation MCP Server running on stdio\n');

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed);
      const res = await handleMessage(msg);
      if (res) {
        process.stdout.write(JSON.stringify(res) + '\n');
      }
    } catch (e) {
      process.stderr.write(`[MCP Error] Failed to parse JSON-RPC: ${e.message}\n`);
    }
  });

  rl.on('close', () => {
    process.stderr.write('[MCP Veo] Connection closed\n');
    process.exit(0);
  });
}
