import readline from 'node:readline';
import { VeoClient } from './veo.js';

export { VeoClient };

export const VEO_TOOLS = [
  {
    name: 'veo_generate_video',
    description: 'Generate a 720p 24fps MP4 video with Google Veo, poll until done, and download it.',
    parameters: {
      type: 'object',
      properties: {
        prompt: { type: 'string', description: 'Video prompt (scene, camera, style, lighting)' },
        destPath: { type: 'string', description: 'Output MP4 path (default: "generated_video.mp4")' },
        timeout: { type: 'number', description: 'Max wait in seconds (default: 900)' },
        account: { type: 'string', description: 'Account name or index from cookies.json' },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'veo_poll_video',
    description: 'Poll an in-progress Veo generation by chatId and download the MP4 when ready.',
    parameters: {
      type: 'object',
      properties: {
        chatId: { type: 'string', description: 'Chat ID returned by veo_generate_video' },
        destPath: { type: 'string', description: 'Output MP4 path (default: "generated_video.mp4")' },
        timeout: { type: 'number', description: 'Max wait in seconds (default: 600)' },
      },
      required: ['chatId'],
    },
  },
  {
    name: 'veo_list_accounts',
    description: 'List loaded Google accounts and active status.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'veo_switch_account',
    description: 'Switch the active Google account by name or index.',
    parameters: {
      type: 'object',
      properties: {
        account: { type: 'string', description: 'Account name or numeric index' },
      },
      required: ['account'],
    },
  },
];

const formatResult = (heading, res) => {
  const lines = [heading, `Chat ID: ${res.chatId}`];
  if (res.savedPath) lines.push(`Saved to: ${res.savedPath} (${res.fileSize} bytes)`);
  for (const v of res.videos || []) {
    lines.push('', `- ${v.name} (${v.mime})`, `  URL: ${v.url}`);
    if (v.downloadUrl) lines.push(`  Direct download: ${v.downloadUrl}`);
  }
  return lines.join('\n');
};

export async function executeVeoTool(client, name, args = {}) {
  switch (name) {
    case 'veo_generate_video': {
      const { prompt, destPath = 'generated_video.mp4', timeout = 900, account } = args;
      if (!prompt) throw new Error('Missing required argument: prompt');
      const res = await client.generate({ prompt, destPath, timeout, account });
      if (!res.ready) {
        return `Rendering. Chat ID: ${res.chatId}${res.text ? `\n${res.text}` : ''}`;
      }
      return formatResult('Video ready.', res);
    }

    case 'veo_poll_video': {
      const { chatId, destPath = 'generated_video.mp4', timeout = 600 } = args;
      if (!chatId) throw new Error('Missing required argument: chatId');
      const res = await client.poll({ chatId, destPath, timeout });
      if (!res.ready) {
        return `Still rendering. Chat ID: ${res.chatId}${res.text ? `\n${res.text}` : ''}`;
      }
      return formatResult('Video ready.', res);
    }

    case 'veo_list_accounts':
      return JSON.stringify(client.listAccounts(), null, 2);

    case 'veo_switch_account': {
      const { account } = args;
      if (account === undefined || account === null) {
        throw new Error('Missing required argument: account');
      }
      return `Switched active account to: ${client.useAccount(account).name}`;
    }

    default:
      throw new Error(`Unknown Veo tool: ${name}`);
  }
}

export default async function opencodeVeoPlugin() {
  const veo = new VeoClient();
  const tool = Object.fromEntries(
    VEO_TOOLS.map(({ name, description, parameters }) => [
      name,
      { description, parameters, execute: (args) => executeVeoTool(veo, name, args) },
    ])
  );
  return { tool };
}

export function createMcpHandler(options = {}) {
  const veo = new VeoClient(options);
  const mcpTools = VEO_TOOLS.map(({ name, description, parameters }) => ({
    name,
    description,
    inputSchema: parameters,
  }));

  return async function handleMessage(message) {
    if (!message || typeof message !== 'object') return null;
    const { id, method, params } = message;

    if (id === undefined || id === null) return null;

    switch (method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: 'opencode-veo', version: '1.0.0' },
          },
        };

      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };

      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: mcpTools } };

      case 'tools/call': {
        const { name, arguments: args = {} } = params || {};
        try {
          const text = await executeVeoTool(veo, name, args);
          return {
            jsonrpc: '2.0',
            id,
            result: { content: [{ type: 'text', text }], isError: false },
          };
        } catch (err) {
          return {
            jsonrpc: '2.0',
            id,
            result: { content: [{ type: 'text', text: `Error: ${err.message}` }], isError: true },
          };
        }
      }

      default:
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Method not found: ${method}` },
        };
    }
  };
}

export function startMcpServer(options = {}) {
  const handleMessage = createMcpHandler(options);
  const rl = readline.createInterface({ input: process.stdin, terminal: false });

  process.stderr.write('[opencode-veo] MCP server running on stdio\n');

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const res = await handleMessage(JSON.parse(trimmed));
      if (res) process.stdout.write(`${JSON.stringify(res)}\n`);
    } catch (err) {
      process.stderr.write(`[opencode-veo] Invalid JSON-RPC: ${err.message}\n`);
    }
  });

  rl.on('close', () => process.exit(0));
}
