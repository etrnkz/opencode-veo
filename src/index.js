import { createRequire } from 'node:module';
import readline from 'node:readline';
import { VeoClient } from './veo.js';

const require = createRequire(import.meta.url);
const { version: PKG_VERSION } = require('../package.json');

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
    description: 'Switch the active Google account by name or index (e.g. "main" or "0").',
    parameters: {
      type: 'object',
      properties: {
        account: { type: 'string', description: 'Account name or index string' },
      },
      required: ['account'],
    },
  },
];

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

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
  if (!isPlainObject(args)) {
    throw new Error('Invalid arguments: expected an object');
  }

  switch (name) {
    case 'veo_generate_video': {
      const { prompt, destPath = 'generated_video.mp4', timeout = 900, account } = args;
      const res = await client.generate({ prompt, destPath, timeout, account });
      if (!res.ready) {
        return `Rendering. Chat ID: ${res.chatId}${res.text ? `\n${res.text}` : ''}`;
      }
      return formatResult('Video ready.', res);
    }

    case 'veo_poll_video': {
      const { chatId, destPath = 'generated_video.mp4', timeout = 600 } = args;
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
      if (
        (typeof account !== 'string' && typeof account !== 'number') ||
        String(account).trim() === ''
      ) {
        throw new Error('Invalid or missing account');
      }
      if (client.listAccounts().length === 0) {
        throw new Error('Authentication required. Add cookies.json or set VEO_COOKIE.');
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
    if (!isPlainObject(message) || message.jsonrpc !== '2.0') {
      return {
        jsonrpc: '2.0',
        id: isPlainObject(message) && message.id !== undefined ? message.id : null,
        error: { code: -32600, message: 'Invalid Request' },
      };
    }

    const { id, method, params } = message;
    if (id === undefined) return null;
    if (id === null) {
      return {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32600, message: 'Invalid Request: id must not be null' },
      };
    }

    if (typeof method !== 'string') {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32600, message: 'Invalid Request: missing method' },
      };
    }

    switch (method) {
      case 'initialize':
        return {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: 'opencode-veo', version: PKG_VERSION },
          },
        };

      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };

      case 'tools/list':
        return { jsonrpc: '2.0', id, result: { tools: mcpTools } };

      case 'tools/call': {
        if (!isPlainObject(params) || typeof params.name !== 'string' || !params.name.trim()) {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: 'Invalid params: expected { name, arguments? }' },
          };
        }
        const toolArgs = params.arguments === undefined ? {} : params.arguments;
        if (!isPlainObject(toolArgs)) {
          return {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: 'Invalid params: arguments must be an object' },
          };
        }
        try {
          const text = await executeVeoTool(veo, params.name, toolArgs);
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
  let queue = Promise.resolve();

  process.stderr.write('[opencode-veo] MCP server running on stdio\n');

  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    queue = queue.then(async () => {
      let msg;
      try {
        msg = JSON.parse(trimmed);
      } catch (err) {
        process.stdout.write(
          `${JSON.stringify({
            jsonrpc: '2.0',
            id: null,
            error: { code: -32700, message: `Parse error: ${err.message}` },
          })}\n`
        );
        return;
      }

      try {
        const res = await handleMessage(msg);
        if (res) process.stdout.write(`${JSON.stringify(res)}\n`);
      } catch (err) {
        process.stderr.write(`[opencode-veo] Handler error: ${err.message}\n`);
      }
    });
  });

  rl.on('close', () => {
    queue.finally(() => process.exit(0));
  });
}
