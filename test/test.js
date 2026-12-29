import assert from 'node:assert/strict';
import { VeoClient, createMcpHandler, VEO_TOOLS, default as opencodeVeoPlugin } from '../src/index.js';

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

// MCP handler
const handler = createMcpHandler({ cookiesFile: false });

const initRes = await handler({ jsonrpc: '2.0', id: 1, method: 'initialize' });
assert.equal(initRes.result.serverInfo.name, 'opencode-veo');

const pingRes = await handler({ jsonrpc: '2.0', id: 2, method: 'ping' });
assert.deepEqual(pingRes.result, {});

const listRes = await handler({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
assert.equal(listRes.result.tools.length, 4);

const accountsRes = await handler({
  jsonrpc: '2.0',
  id: 4,
  method: 'tools/call',
  params: { name: 'veo_list_accounts', arguments: {} },
});
assert.equal(accountsRes.result.isError, false);

const badCall = await handler({
  jsonrpc: '2.0',
  id: 5,
  method: 'tools/call',
  params: { name: 'veo_poll_video', arguments: {} },
});
assert.equal(badCall.result.isError, true);

const unknownMethod = await handler({ jsonrpc: '2.0', id: 6, method: 'unknown/method' });
assert.equal(unknownMethod.error.code, -32601);

// Notification returns null
assert.equal(await handler({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);

// VeoClient
const veo = new VeoClient({ cookiesFile: false });
assert.ok(Array.isArray(veo.listAccounts()));

console.log('ok');
