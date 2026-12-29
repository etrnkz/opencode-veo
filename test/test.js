import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  VeoClient,
  createMcpHandler,
  executeVeoTool,
  VEO_TOOLS,
  default as opencodeVeoPlugin,
} from '../src/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cliPath = path.join(root, 'src', 'cli.js');

const runCli = (args, input) =>
  spawnSync(process.execPath, [cliPath, ...args], { encoding: 'utf8', input });

// Tool definitions
assert.equal(VEO_TOOLS.length, 4);
assert.deepEqual(
  VEO_TOOLS.map((t) => t.name),
  ['veo_generate_video', 'veo_poll_video', 'veo_list_accounts', 'veo_switch_account']
);

// OpenCode plugin interface
const plugin = await opencodeVeoPlugin();
assert.ok(plugin.tool.veo_generate_video);
assert.equal(typeof plugin.tool.veo_generate_video.execute, 'function');

// Explicit missing cookiesFile fails instead of falling back
assert.throws(() => new VeoClient({ cookiesFile: path.join(os.tmpdir(), 'definitely-missing-cookies.json') }), /Cookies file not found/);

// Validation & normalized auth error
const veo = new VeoClient({ cookiesFile: false });
assert.ok(Array.isArray(veo.listAccounts()));
await assert.rejects(() => veo.generate({ prompt: '   ' }), /Invalid or missing prompt/);
await assert.rejects(() => veo.generate({ prompt: 123 }), /Invalid or missing prompt/);
await assert.rejects(() => veo.generate({ prompt: 'cat', timeout: -1 }), /Invalid timeout/);
await assert.rejects(() => veo.generate({ prompt: 'cat', timeout: 1e308 }), /Invalid timeout/);
await assert.rejects(() => veo.generate({ prompt: 'cat', timeout: 2_147_484 }), /Invalid timeout/);
await assert.rejects(() => veo.generate({ prompt: 'cat', account: '' }), /Invalid or missing account/);
await assert.rejects(() => veo.generate({ prompt: 'cat', account: 'main' }), /cookies\.json|VEO_COOKIE/);
await assert.rejects(() => veo.poll({ chatId: '   ' }), /Invalid or missing chatId/);
await assert.rejects(() => veo.generate({ prompt: 'cat' }), /cookies\.json|VEO_COOKIE/);
await assert.rejects(() => executeVeoTool(veo, 'veo_generate_video', null), /expected an object/);
await assert.rejects(() => executeVeoTool(veo, 'veo_switch_account', { account: '' }), /Invalid or missing account/);
await assert.rejects(() => executeVeoTool(veo, 'veo_switch_account', { account: {} }), /Invalid or missing account/);

// Mocked generate/poll/download happy path
const tmpFile = path.join(os.tmpdir(), `opencode-veo-test-${Date.now()}.mp4`);
try {
  const mockVeo = new VeoClient({ cookiesFile: false });
  mockVeo.gemini = {
    generateVideo: async () => ({
      ready: true,
      chatId: 'c_test',
      text: '',
      videos: [{ name: 'clip.mp4', mime: 'video/mp4', url: 'https://example.com/v.mp4' }],
    }),
    waitForVideo: async () => ({
      ready: false,
      chatId: 'c_test',
      text: 'still working',
      videos: [],
    }),
    downloadVideo: async (_v, dest) => {
      fs.writeFileSync(dest, Buffer.alloc(16, 1));
      return dest;
    },
  };
  const genRes = await mockVeo.generate({ prompt: 'ocean waves', destPath: tmpFile });
  assert.equal(genRes.ready, true);
  assert.equal(genRes.savedPath, path.resolve(tmpFile));
  assert.equal(genRes.fileSize, 16);

  const pollRes = await mockVeo.poll({ chatId: 'c_test', destPath: tmpFile });
  assert.equal(pollRes.ready, false);
  assert.equal(pollRes.savedPath, null);
} finally {
  fs.rmSync(tmpFile, { force: true });
}

// MCP handler JSON-RPC checks
const handler = createMcpHandler({ cookiesFile: false });
assert.equal((await handler({ jsonrpc: '2.0', id: 1, method: 'initialize' })).result.serverInfo.name, 'opencode-veo');
assert.deepEqual((await handler({ jsonrpc: '2.0', id: 2, method: 'ping' })).result, {});
assert.equal((await handler({ jsonrpc: '2.0', id: 3, method: 'tools/list' })).result.tools.length, 4);
assert.equal(
  (await handler({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'veo_list_accounts', arguments: {} } }))
    .result.isError,
  false
);
assert.equal(
  (await handler({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'veo_poll_video', arguments: {} } }))
    .result.isError,
  true
);
assert.equal((await handler({ jsonrpc: '2.0', id: 6, method: 'unknown/method' })).error.code, -32601);
assert.equal((await handler('bad')).error.code, -32600);
assert.equal((await handler([])).error.code, -32600);
assert.equal((await handler({ jsonrpc: '1.0', id: 9, method: 'ping' })).error.code, -32600);
assert.equal((await handler({ jsonrpc: '2.0', id: null, method: 'ping' })).error.code, -32600);
assert.equal((await handler({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: null })).error.code, -32602);
assert.equal(
  (await handler({ jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'veo_generate_video', arguments: null } }))
    .error.code,
  -32602
);
assert.equal(await handler({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);

// MCP stdio parse error & ordering
const mcpRun = runCli(
  ['mcp'],
  ['not json', '{"jsonrpc":"2.0","id":1,"method":"ping"}', '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'].join('\n')
);
assert.equal(mcpRun.status, 0);
const mcpLines = mcpRun.stdout.trim().split('\n').map((l) => JSON.parse(l));
assert.equal(mcpLines.length, 3);
assert.equal(mcpLines[0].error.code, -32700);
assert.equal(mcpLines[1].id, 1);
assert.equal(mcpLines[2].id, 2);

// CLI flag handling
assert.equal(runCli(['--help']).status, 0);
assert.match(runCli(['--help']).stdout, /Usage:/);
assert.equal(runCli(['-h']).status, 0);
assert.equal(runCli(['--version']).status, 0);
assert.equal(runCli(['--unknown']).status, 1);
assert.equal(runCli(['-o']).status, 1);
assert.equal(runCli(['--poll']).status, 1);
assert.equal(runCli(['--poll', '-o', 'out.mp4']).status, 1);
assert.equal(runCli(['-t', 'bad', 'prompt']).status, 1);
assert.match(runCli(['-t', 'bad', 'prompt']).stderr, /Invalid timeout/);
assert.match(runCli(['-t', '-5', 'prompt']).stderr, /Invalid timeout: -5/);
assert.match(runCli(['-t', '1e308', 'prompt']).stderr, /Invalid timeout/);
assert.equal(runCli(['--poll', 'c_123', 'extra']).status, 1);
assert.equal(runCli(['mcp', '--help']).status, 0);
assert.equal(runCli(['mcp', 'extra']).status, 1);
assert.equal(runCli(['--mcp', 'extra']).status, 1);
assert.equal(runCli(['--list-accounts', 'extra']).status, 1);
assert.equal(runCli(['--version', 'extra']).status, 1);
assert.equal(runCli(['-o', 'out.mp4']).status, 1);
assert.equal(runCli(['--poll', 'c_1', '--poll', 'c_2']).status, 1);
assert.equal(runCli(['--timeout=bad', 'cat']).status, 1);
assert.equal(runCli(['-t', '0x10', 'cat']).status, 1);
assert.equal(runCli(['-t', '2147484', 'cat']).status, 1);
assert.equal(runCli(['-a', '', 'cat']).status, 1);
assert.equal(runCli(['--list-accounts']).status, 0);

console.log('ok');
